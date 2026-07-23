'use strict';

// Re-send airdrops whose batches FAILED (e.g. "Transaction too large" when the
// batch size was too big). Groups every airdrop row with status='failed' by
// reward mint + recipient, sums what each is owed, re-sends with the CURRENT
// AIRDROP_BATCH_SIZE, and marks the old rows status='resent' so a second run
// can never double-pay anyone (retry state lives in the newly recorded rows).
//   node scripts/resend-failed.js            # preview only
//   node scripts/resend-failed.js --confirm  # actually send
const { config, hr, requireConfirm } = require('./_util');
const db = require('../src/db');
const { getDb } = require('../src/db');
const { airdropToken } = require('../src/solana/airdrop');

(async () => {
  hr('RESEND FAILED AIRDROPS');
  await db.connect();
  const col = getDb().collection('airdrops');
  const failed = await col.find({ status: 'failed' }).toArray();
  if (failed.length === 0) {
    console.log('No failed airdrops — nothing to do.');
    await db.close();
    process.exit(0);
  }

  // mint -> recipient -> { totalRaw, totalUi, cycleId }; plus all row ids to retire.
  const byMint = new Map();
  const allIds = [];
  for (const row of failed) {
    allIds.push(row.id);
    let recips = byMint.get(row.reward_mint);
    if (!recips) {
      recips = new Map();
      byMint.set(row.reward_mint, recips);
    }
    let r = recips.get(row.recipient);
    if (!r) {
      r = { totalRaw: 0n, totalUi: 0, cycleId: 0 };
      recips.set(row.recipient, r);
    }
    r.totalRaw += BigInt(row.amount_raw);
    r.totalUi += row.amount_ui || 0;
    r.cycleId = Math.max(r.cycleId, row.cycle_id || 0);
  }

  for (const [mint, recips] of byMint) {
    let ui = 0;
    for (const r of recips.values()) ui += r.totalUi;
    console.log(`  ${mint}: ${recips.size} recipients owed ~${ui.toLocaleString('en-US')} (${failed.length} failed rows total)`);
  }

  const ok = await requireConfirm(
    `re-send ${failed.length} failed sends across ${byMint.size} token(s), batch size ${config.airdropBatchSize}`
  );
  if (!ok) {
    await db.close();
    process.exit(0);
  }

  for (const [mint, recips] of byMint) {
    const allocations = [...recips.entries()].map(([owner, r]) => ({
      owner,
      amountRaw: r.totalRaw.toString(),
    }));
    const cycleId = Math.max(...[...recips.values()].map((r) => r.cycleId));
    const result = await airdropToken({ rewardMint: mint, allocations, cycleId });
    console.log(`  ${mint}: sent=${result.sent} failed=${result.failed}`);
  }

  // Retire the old rows AFTER the resend: outcomes now live in the new rows.
  await col.updateMany(
    { id: { $in: allIds }, status: 'failed' },
    { $set: { status: 'resent', resent_at: new Date().toISOString() } }
  );
  console.log(`Marked ${allIds.length} old failed rows as 'resent'.`);
  await db.close();
  process.exit(0);
})().catch((e) => {
  console.error('\n❌ FAILED:', e.message);
  process.exit(1);
});
