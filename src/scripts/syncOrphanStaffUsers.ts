/**
 * Standalone Migration / Startup CLI Script (Step 30):
 * Scans all existing internal User accounts (INSTITUTE_ADMIN, CO_ADMIN,
 * OFFICE_STAFF, ACCOUNTANT, TEACHER, LIBRARIAN, etc.) across every tenant
 * and creates linked StaffMember HR records for any orphan accounts.
 *
 * Usage:
 *   node src/scripts/syncOrphanStaffUsers.js
 */

require('dotenv').config();
const _staffSyncService_mod = require('../services/staffSync.service');

const staffSyncService = _staffSyncService_mod?.default || _staffSyncService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

async function main() {
  console.log('===============================================================');
  console.log('🔄 Staff-First Architecture: Orphan Admin/Staff User Auto-Sync');
  console.log('===============================================================');

  const result = await staffSyncService.syncAllOrphanInternalUsers();

  console.log(`✅ Total internal users scanned : ${result.scanned}`);
  console.log(`✅ Orphan users synced to HR   : ${result.syncedCount}`);
  if (result.syncedUserIds.length > 0) {
    console.log(`📋 Synced User IDs             : ${result.syncedUserIds.join(', ')}`);
  } else {
    console.log('✨ Zero orphan admin/staff accounts found. All personnel are synced!');
  }
  console.log('===============================================================\n');
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error('Orphan staff sync migration failed:', err);
      process.exit(1);
    });
}

export default { runOrphanStaffSync: main };
