# BABYKET / $KET rebrand — design

**Date:** 2026-07-08
**Status:** Approved

## Goal

Reuse the existing claim → buy → airdrop engine for a new token pair:

- **Holder token:** BABYKET ("baby ket") — to be deployed on pump.fun; its
  creator fees fund every cycle. `TOKEN_MINT` stays blank in `.env` until deploy.
- **Reward token:** $KET — `9Pfync3ejPC9eHqVzq3nYQJAhyhjqpnB9UsaSfLxpump`.

## Cycle (unchanged mechanics, new parameters)

Every **5 minutes** (`POLL_SCHEDULE=*/5 * * * *`, was every 3):

1. Claim whatever pump.fun creator fees have accrued to BABYKET (skip silently
   when the vault is empty).
2. Buy $KET with **80%** of the claimed SOL; 20% stays in the operating wallet
   for tx fees + per-recipient ATA rent.
3. Airdrop the bought $KET to BABYKET holders, **pro-rata by holdings**,
   no per-wallet cap, minimum hold **100,000** BABYKET.

## Changes

Same shape as the previous rebrand of this engine, applied to a fresh repo
(github.com/blockfile/ket):

- Env/config: the reward-mint vars become `KET_MINT`/`KET_BUY_PCT`
  (config keys `ketMint`/`ketBuyPct`); `TOKEN_SYMBOL=BABYKET`;
  Mongo default db → `babyket`; poll default → `*/5 * * * *`.
- Rename the old-brand references across `server.js`, `src/`, tests,
  `package.json`, `.env.example`, `docs/DEPLOY.md`. API fields follow
  (`ketDistributed`, `/airdrops?token=KET|BABYKET`).
- Historical specs/plans from earlier incarnations are not carried over.

No structural changes: DRY_RUN mode, batching, clusters/excludes, routes, and
the scheduler all stay as they are.
