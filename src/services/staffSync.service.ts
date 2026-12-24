/**
 * Staff-First Single Source of Truth Synchronization Service
 * Eliminates orphan internal User accounts by ensuring every internal user
 * (INSTITUTE_ADMIN, CO_ADMIN, OFFICE_STAFF, ACCOUNTANT, TEACHER, LIBRARIAN, BRANCH_ADMIN, STAFF)
 * always owns a linked StaffMember HR profile.
 */

const { prisma } = require('../config/database');
const _userRepository_mod = require('../repositories/user.repository');

const userRepository = _userRepository_mod?.default || _userRepository_mod;
const _hrRepository_mod = require('../repositories/hr.repository');

const hrRepository = _hrRepository_mod?.default || _hrRepository_mod;
const _tenantRepository_mod = require('../repositories/tenant.repository');

const tenantRepository = _tenantRepository_mod?.default || _tenantRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const INTERNAL_STAFF_ROLES = [
  'INSTITUTE_ADMIN',
  'CO_ADMIN',
  'OFFICE_STAFF',
  'ACCOUNTANT',
  'TEACHER',
  'LIBRARIAN',
  'BRANCH_ADMIN',
  'STAFF',
];

const ROLE_DEFAULT_DESIGNATIONS = {
  INSTITUTE_ADMIN: { en: 'Principal / Institute Admin', bn: 'অধ্যক্ষ / প্রতিষ্ঠান প্রধান', dept: 'Administration', cat: 'NON_TEACHING' },
  CO_ADMIN: { en: 'Vice Principal / Co-Admin', bn: 'উপাধ্যক্ষ / সাব-অ্যাডমিন', dept: 'Administration', cat: 'NON_TEACHING' },
  OFFICE_STAFF: { en: 'Office Staff / Operator', bn: 'অফিস সহকারী / অপারেটর', dept: 'Administration', cat: 'NON_TEACHING' },
  ACCOUNTANT: { en: 'Accountant / Cashier', bn: 'হিসাবরক্ষক / ক্যাশিয়ার', dept: 'Accounts & Finance', cat: 'NON_TEACHING' },
  TEACHER: { en: 'Assistant Teacher / Faculty', bn: 'শিক্ষক / অনুষদ সদস্য', dept: 'Academic Faculty', cat: 'TEACHING' },
  LIBRARIAN: { en: 'Librarian', bn: 'গ্রন্থাগারিক', dept: 'Library', cat: 'NON_TEACHING' },
  BRANCH_ADMIN: { en: 'Branch Administrator', bn: 'ব্রাঞ্চ অ্যাডমিন', dept: 'Administration', cat: 'NON_TEACHING' },
  STAFF: { en: 'Support Staff', bn: 'সহায়ক কর্মী', dept: 'Administration', cat: 'NON_TEACHING' },
};

class StaffSyncService {
  getInternalRoles() {
    return [...INTERNAL_STAFF_ROLES];
  }

  isInternalRole(role) {
    return INTERNAL_STAFF_ROLES.includes(String(role || '').toUpperCase());
  }

  /**
   * Ensures a single internal User has a linked StaffMember record (idempotent).
   * Used during Tenant Provisioning, Password Reset auto-creation, Onboarding, and Orphan Auto-Sync.
   */
  async ensureStaffForUser(user, tenant = null, txClient = null) {
    if (!user || !user.tenantId || !this.isInternalRole(user.role)) {
      return null;
    }

    const roleMeta = ROLE_DEFAULT_DESIGNATIONS[user.role] || ROLE_DEFAULT_DESIGNATIONS.STAFF;
    const tenantObj = tenant || (await tenantRepository.findById(user.tenantId));
    const tenantCode = (tenantObj?.code || 'RMSC').toUpperCase().replace(/[^A-Z0-9]/g, '');

    // 1. Prisma / SQL sync if active database transaction or connection exists
    if (txClient || (process.env.DB_DISABLED !== 'true' && prisma && prisma.staffMember)) {
      const db = txClient || prisma;
      try {
        let dbStaff = await db.staffMember.findFirst({
          where: { tenantId: user.tenantId, userId: user.id },
        });

        if (!dbStaff && (user.email || user.phone)) {
          const orConditions = [];
          if (user.email) orConditions.push({ email: user.email });
          if (user.phone) orConditions.push({ phone: user.phone });
          if (orConditions.length > 0) {
            dbStaff = await db.staffMember.findFirst({
              where: { tenantId: user.tenantId, userId: null, OR: orConditions },
            });
          }
        }

        if (!dbStaff) {
          const existingCount = await db.staffMember.count({ where: { tenantId: user.tenantId } });
          const prefix = roleMeta.cat === 'TEACHING' ? 'TCH' : user.role === 'INSTITUTE_ADMIN' ? 'ADM' : 'STF';
          const empId = `${tenantCode}-${prefix}-${String(existingCount + 1).padStart(3, '0')}`;
          dbStaff = await db.staffMember.create({
            data: {
              tenantId: user.tenantId,
              employeeId: empId,
              category: roleMeta.cat,
              fullName: user.fullName || user.username || 'Staff Member',
              fullNameBn: user.fullNameBn || user.fullName || 'স্টাফ সদস্য',
              designation: user.designation || roleMeta.en,
              designationBn: roleMeta.bn,
              department: roleMeta.dept,
              gender: user.gender || 'MALE',
              phone: user.phone || null,
              email: user.email || null,
              joiningDate: user.createdAt ? new Date(user.createdAt) : new Date(),
              employmentType: 'PERMANENT',
              status: user.status === 'INACTIVE' ? 'SUSPENDED' : 'ACTIVE',
              hasSystemAccess: user.status === 'ACTIVE',
              userId: user.id,
              deviceCode: `DEV-${empId}`,
              verifyToken: `VRF-${empId}-${Math.floor(1000 + Math.random() * 9000)}`,
              basicSalary: user.role === 'INSTITUTE_ADMIN' ? 45000 : 22000,
              houseRent: user.role === 'INSTITUTE_ADMIN' ? 15000 : 6000,
              medicalAllowance: 2000,
              transportAllowance: 2000,
            },
          });
        } else if (!dbStaff.userId) {
          dbStaff = await db.staffMember.update({
            where: { id: dbStaff.id },
            data: {
              userId: user.id,
              hasSystemAccess: user.status === 'ACTIVE',
            },
          });
        }

        // Mirror into in-memory catalog too so views/repositories stay consistent
        this._mirrorIntoMemoryStaff(user, tenantCode, dbStaff);
        return dbStaff;
      } catch (err) {
        if (txClient) throw err;
        logger.debug(`[StaffSyncService] Prisma ensureStaffForUser fallback: ${err.message}`);
      }
    }

    // 2. In-memory StaffMember sync (guarantees 100% consistency even with DB_DISABLED=true)
    return this._mirrorIntoMemoryStaff(user, tenantCode, null);
  }

  _mirrorIntoMemoryStaff(user, tenantCode, dbRecord = null) {
    const existingByUser = hrRepository.memoryStaff.find((s) => s.userId === user.id);
    if (existingByUser) {
      existingByUser.role = user.role;
      existingByUser.hasSystemAccess = user.status === 'ACTIVE';
      existingByUser.isPrimaryAdmin = existingByUser.isPrimaryAdmin || user.role === 'INSTITUTE_ADMIN';
      existingByUser.customPermissions = user.customPermissions || existingByUser.customPermissions || null;
      return existingByUser;
    }

    // Check by matching email or phone without a userId in same tenant
    const existingUnlinked = hrRepository.memoryStaff.find(
      (s) =>
        s.tenantId === user.tenantId &&
        !s.userId &&
        ((user.email && s.email && s.email.toLowerCase() === user.email.toLowerCase()) ||
          (user.phone && s.phone && s.phone === user.phone))
    );

    if (existingUnlinked) {
      existingUnlinked.userId = user.id;
      existingUnlinked.role = user.role;
      existingUnlinked.hasSystemAccess = user.status === 'ACTIVE';
      existingUnlinked.isPrimaryAdmin = existingUnlinked.isPrimaryAdmin || user.role === 'INSTITUTE_ADMIN';
      existingUnlinked.customPermissions = user.customPermissions || null;
      existingUnlinked.updatedAt = new Date();
      return existingUnlinked;
    }

    const roleMeta = ROLE_DEFAULT_DESIGNATIONS[user.role] || ROLE_DEFAULT_DESIGNATIONS.STAFF;
    const count = hrRepository.memoryStaff.filter((s) => s.tenantId === user.tenantId).length + 1;
    const prefix = roleMeta.cat === 'TEACHING' ? 'TCH' : user.role === 'INSTITUTE_ADMIN' ? 'ADM' : 'STF';
    const employeeId = dbRecord?.employeeId || `${tenantCode}-${prefix}-${String(count).padStart(3, '0')}`;

    const created = {
      id: dbRecord?.id || `stf-sync-${user.id.replace(/[^a-zA-Z0-9-]/g, '').slice(-12)}-${count}`,
      tenantId: user.tenantId,
      employeeId,
      category: dbRecord?.category || roleMeta.cat,
      fullName: user.fullName || user.username || 'Staff Member',
      fullNameBn: user.fullNameBn || user.fullName || 'স্টাফ সদস্য',
      designation: user.designation || dbRecord?.designation || roleMeta.en,
      designationBn: roleMeta.bn,
      department: dbRecord?.department || roleMeta.dept,
      gender: user.gender || 'MALE',
      phone: user.phone || null,
      email: user.email || null,
      nidNumber: null,
      bloodGroup: 'B_POSITIVE',
      presentAddress: '',
      permanentAddress: '',
      joiningDate: user.createdAt ? new Date(user.createdAt) : new Date(),
      employmentType: 'PERMANENT',
      status: user.status === 'INACTIVE' ? 'SUSPENDED' : 'ACTIVE',
      photoUrl: user.avatarUrl || null,
      deviceCode: `DEV-${employeeId}`,
      verifyToken: `VRF-${employeeId}-${Math.floor(1000 + Math.random() * 9000)}`,
      basicSalary: user.role === 'INSTITUTE_ADMIN' ? 45000 : 24000,
      houseRent: user.role === 'INSTITUTE_ADMIN' ? 15000 : 6000,
      medicalAllowance: 2000,
      transportAllowance: 2000,
      specialAllowance: 0,
      bankName: 'Islami Bank Bangladesh PLC',
      bankAccountNo: null,
      mobileBankingType: 'bKash',
      mobileBankingNo: user.phone || null,
      hasSystemAccess: user.status === 'ACTIVE',
      userId: user.id,
      role: user.role,
      isPrimaryAdmin: user.role === 'INSTITUTE_ADMIN',
      customPermissions: user.customPermissions || null,
      createdAt: user.createdAt ? new Date(user.createdAt) : new Date(),
      updatedAt: new Date(),
    };

    hrRepository.memoryStaff.push(created);
    return created;
  }

  /**
   * Startup & Migration Auto-Sync:
   * Scans all User records with internal roles across every tenantId.
   * Creates missing StaffMember records so ZERO orphan admins/sub-admins remain.
   */
  async syncAllOrphanInternalUsers() {
    let scanned = 0;
    let syncedCount = 0;
    const syncedUserIds = [];

    // 1. Scan Prisma users if DB is active
    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.user) {
      try {
        const dbUsers = await prisma.user.findMany({
          where: {
            role: { in: INTERNAL_STAFF_ROLES },
            tenantId: { not: null },
          },
          include: { tenant: true },
        });

        for (const u of dbUsers) {
          scanned++;
          const beforeExists = await prisma.staffMember.findFirst({
            where: { tenantId: u.tenantId, userId: u.id },
          });
          if (!beforeExists) {
            await this.ensureStaffForUser(u, u.tenant);
            syncedCount++;
            syncedUserIds.push(u.id);
          } else {
            this._mirrorIntoMemoryStaff(u, (u.tenant?.code || 'RMSC').toUpperCase(), beforeExists);
          }
        }
      } catch (err) {
        logger.debug(`[StaffSyncService] Prisma orphan scan skipped: ${err.message}`);
      }
    }

    // 2. Always scan in-memory User store as well
    const memUsers = userRepository.getAllUsers ? userRepository.getAllUsers() : [];
    for (const u of memUsers) {
      if (!u.tenantId || !this.isInternalRole(u.role)) continue;
      scanned++;
      const alreadyLinked = hrRepository.memoryStaff.some((s) => s.userId === u.id);
      if (!alreadyLinked) {
        const tenant = await tenantRepository.findById(u.tenantId);
        this._mirrorIntoMemoryStaff(u, (tenant?.code || 'RMSC').toUpperCase(), null);
        syncedCount++;
        if (!syncedUserIds.includes(u.id)) {
          syncedUserIds.push(u.id);
        }
      }
    }

    if (syncedCount > 0) {
      logger.info(`[StaffSyncService] Auto-synced ${syncedCount} orphan internal user(s) into StaffMember HR directory (scanned ${scanned} users).`);
    }

    return {
      scanned,
      syncedCount,
      syncedUserIds,
    };
  }
}

export default new StaffSyncService();
module.exports.INTERNAL_STAFF_ROLES = INTERNAL_STAFF_ROLES;
module.exports.ROLE_DEFAULT_DESIGNATIONS = ROLE_DEFAULT_DESIGNATIONS;
