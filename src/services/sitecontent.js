'use strict';

// Content for the Meme1 frontend (GET /api/token, /api/how-it-works,
// /api/eligibility, /api/socials). Shapes mirror the frontend's
// src/api/mockData.js EXACTLY, so the site can set VITE_USE_MOCK=false and
// point VITE_API_BASE_URL at this server with no frontend code changes.
// Edit the copy here; deployment-specific values (contract address, buy/chart
// links, socials) come from .env via config.

const config = require('../config');

function token() {
  return {
    name: 'Baby Ket',
    ticker: '$BabyKet',
    tagline: 'The nine-lived crew that glitched out of the game.',
    narrative:
      'Deep in the neon servers of the Realm, a squad of blue cats clawed their ' +
      'way past the final boss, hit an impossible high score, and glitched ' +
      'straight out of the game. They swapped their whiskers for shades, their ' +
      'catnip for contracts, and booted up a co-op run that never hits Game ' +
      'Over — Baby Ket. Every player who stays online shares in the ' +
      'loot drops. No pay-to-win. No rigged spawns. Just cats, coins, and the ' +
      'highest score the chain has ever logged.',
    contractAddress: config.tokenMint || 'TBA',
    chain: 'Solana',
    buyUrl:
      config.buyUrl || (config.tokenMint ? `https://pump.fun/coin/${config.tokenMint}` : '#'),
  };
}

function socials() {
  return {
    twitter: config.socialTwitter || 'https://x.com/',
    telegram: config.socialTelegram || 'https://t.me/',
    chart:
      config.socialChart ||
      (config.tokenMint ? `https://dexscreener.com/solana/${config.tokenMint}` : '#'),
  };
}

const howItWorks = {
  heading: 'How to Play',
  subheading: 'Four levels stand between you and the loot drop.',
  steps: [
    {
      id: 1,
      dice: '1',
      title: 'Insert Coin',
      body: 'Boot up a wallet and load it with SOL. Every player needs credits before the run begins.',
    },
    {
      id: 2,
      dice: '2',
      title: 'Pick Your Player',
      body: 'Swap SOL for $BabyKet to spawn in. Your bag is your level — the bigger the bag, the higher your rank.',
    },
    {
      id: 3,
      dice: '3',
      title: 'Stay in the Game',
      body: 'Hold your $BabyKet and keep your run alive. The game scans the chain and flags every player still online.',
    },
    {
      id: 4,
      dice: '4',
      title: 'Grab the Loot Drop',
      body: 'Creator fees respawn as loot and rain down on holders. Stay online, hold the line, and collect the drop.',
    },
  ],
};

const eligibility = {
  heading: 'Game Rules',
  subheading: 'Meet the rules and the game ranks you as an active player.',
  rules: [
    {
      id: 1,
      icon: 'shield',
      title: 'Minimum Level',
      body: `Hold at least ${config.minHold.toLocaleString('en-US')} $BabyKet to be ranked as an active player on the board.`,
    },
    {
      id: 2,
      icon: 'scroll',
      title: 'No Rage-Quitting',
      body: 'Wallets that dump below the minimum level between snapshots skip the next loot drop.',
    },
    {
      id: 3,
      icon: 'potion',
      title: 'Keep Your Streak',
      body: 'Snapshots spawn at random. Diamond-pawed players who never log off earn weighted rewards.',
    },
    {
      id: 4,
      icon: 'dice',
      title: 'One Player, One Score',
      body: 'Loot scales with your bag, not your wallet count. No smurf accounts farming extra drops.',
    },
  ],
};

module.exports = { token, socials, howItWorks, eligibility };
