#!/usr/bin/env node
/**
 * Retroactive Pre-Admission Monthly Ledger Cleanup Script
 * Usage:
 *   node src/scripts/cleanupPreAdmissionLedgers.js           # Dry-run summary (default)
 *   node src/scripts/cleanupPreAdmissionLedgers.js --apply   # Delete erroneous unpaid pre-admission rows
 */

require('dotenv').config();
const _feeLedgerService_mod = require('../services/feeLedger.service');

const feeLedgerService = _feeLedgerService_mod?.default || _feeLedgerService_mod;

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const tenantArg = args.find((a) => a.startsWith('--tenant='));
  const tenantId = tenantArg ? tenantArg.split('=')[1] : null;

  const summary = await feeLedgerService.cleanupPreAdmissionLedgers({ tenantId, apply });
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error('Cleanup failed:', err);
  process.exit(1);
});
