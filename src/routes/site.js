'use strict';

// Endpoints for the Meme1 frontend, mounted under /api. Paths and response
// shapes match the frontend's src/api/config.js ENDPOINTS table exactly:
//   GET /api/token         — identity/copy for the hero + TV guide
//   GET /api/stats         — { marketCap, ketDistributed, totalHolders, ... }
//   GET /api/how-it-works  — static copy
//   GET /api/eligibility   — static copy
//   GET /api/socials       — links
//   GET /api/rewards       — live feed: countdown + recent $KET airdrops

const express = require('express');
const config = require('../config');
const repo = require('../db/repository');
const scheduler = require('../jobs/scheduler');
const { nextRun } = require('../services/countdown');
const { getMarketData } = require('../services/marketdata');
const content = require('../services/sitecontent');

const router = express.Router();

// Tiny in-memory TTL cache (same pattern as public.js): the rewards feed is
// polled every 15s per visitor, so DB reads are shared across clients.
function cached(ttlMs, fn) {
  let value;
  let expires = 0;
  let inflight = null;
  return async () => {
    if (Date.now() < expires) return value;
    if (inflight) return inflight;
    inflight = (async () => {
      try {
        value = await fn();
        expires = Date.now() + ttlMs;
        return value;
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  };
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

router.get('/token', (req, res) => res.json(content.token()));
router.get('/how-it-works', (req, res) => res.json(content.howItWorks));
router.get('/eligibility', (req, res) => res.json(content.eligibility));
router.get('/socials', (req, res) => res.json(content.socials()));

// Successful-send totals per reward mint; shared by /stats and /rewards.
const loadTotals = cached(10000, () => repo.getAirdropTotals());

const ketTotal = (byMint) =>
  round2(config.ketMint && byMint[config.ketMint] ? byMint[config.ketMint].totalUi : 0);

const loadStats = cached(15000, async () => {
  const [byMint, holderCounts, market] = await Promise.all([
    loadTotals(),
    repo.getLatestEligibleHolders(),
    getMarketData().catch(() => ({ marketCap: null })),
  ]);
  return {
    marketCap: market.marketCap ?? null,
    marketCapSymbol: 'USD',
    ketDistributed: ketTotal(byMint),
    distributedSymbol: '$KET',
    totalHolders: holderCounts.total ?? holderCounts.eligible,
    updatedAt: new Date().toISOString(),
  };
});

router.get('/stats', async (req, res, next) => {
  try {
    res.json(await loadStats());
  } catch (err) {
    next(err);
  }
});

// Recent successful $KET sends, newest first, in the feed's row shape.
const loadRewardTxs = cached(5000, async () => {
  const { items } = await repo.getAirdrops(50, 0, config.ketMint);
  return items
    .filter((a) => a.status === 'ok')
    .map((a) => ({
      id: String(a.id),
      wallet: a.recipient,
      amount: round2(a.amount_ui),
      symbol: '$KET',
      txHash: a.signature,
      txUrl: a.signature ? `https://solscan.io/tx/${a.signature}` : '#',
      timestamp: a.created_at,
    }));
});

router.get('/rewards', async (req, res, next) => {
  try {
    const [transactions, byMint] = await Promise.all([loadRewardTxs(), loadTotals()]);
    // Not cached: nextDropAt must track the wall clock so countdowns stay live.
    const { nextAirdropAt, intervalSec } = nextRun(config.pollSchedule, Date.now());
    res.json({
      status: scheduler.getState().isRunning ? 'distributing' : 'counting',
      nextDropAt: new Date(nextAirdropAt).toISOString(),
      intervalSeconds: intervalSec,
      totalDistributed: ketTotal(byMint),
      transactions,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
