/**
 * Guardian-to-Student Ownership Scoping Helper
 * Single Source of Truth for resolving ONLY the students linked to a logged-in GUARDIAN/PARENT
 * within their own tenant_id. Never falls back to returning all students.
 */

const { prisma } = require('../config/database');
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

async function getGuardianStudents(user, tenantIdOverride = null) {
  if (!user) return [];
  const tenantId = user.tenantId || tenantIdOverride;
  if (!tenantId) return [];

  const matchedMap = new Map();

  // 1. Prisma DB lookup via GuardianProfile -> StudentGuardian -> StudentProfile
  if (process.env.DB_DISABLED !== 'true' && prisma && prisma.studentProfile) {
    try {
      const dbStudents = await prisma.studentProfile.findMany({
        where: {
          tenantId,
          guardians: {
            some: {
              guardian: {
                userId: user.id,
              },
            },
          },
        },
        include: {
          user: { select: { id: true, fullName: true, fullNameBn: true, avatarUrl: true } },
          enrollments: {
            where: { isCurrent: true },
            include: { class: true, section: true },
            take: 1,
          },
        },
      });
      for (const s of dbStudents) {
        matchedMap.set(s.id, s);
      }
    } catch (err) {
      logger.debug('[guardianScope] Prisma lookup fallback:', err.message);
    }
  }

  // 2. Repository / in-memory lookup (supports linkedChildren codes/ids and GuardianProfile fields)
  try {
    const res = await studentRepository.findStudents(tenantId, { limit: 1000, page: 1 });
    const allTenantStudents = res?.students || [];
    const linkedCodes = Array.isArray(user.linkedChildren) ? user.linkedChildren.filter(Boolean) : [];
    const userEmail = user.email ? String(user.email).trim().toLowerCase() : null;
    const userPhone = user.phone ? String(user.phone).trim() : null;

    for (const s of allTenantStudents) {
      if (!s || s.tenantId !== tenantId) continue;

      const byLinkedList =
        linkedCodes.length > 0 &&
        (linkedCodes.includes(s.id) || linkedCodes.includes(s.studentIdCode));

      const guardians = Array.isArray(s.guardians) ? s.guardians : [];
      const byGuardianRelation = guardians.some((g) => {
        if (!g) return false;
        if (g.userId && g.userId === user.id) return true;
        if (g.guardian && g.guardian.userId === user.id) return true;
        const gEmail = (g.guardianEmail || g.guardian?.guardianEmail || '').trim().toLowerCase();
        if (userEmail && gEmail && gEmail === userEmail) return true;
        if (userPhone && (g.fatherPhone === userPhone || g.motherPhone === userPhone)) return true;
        return false;
      });

      const byStudentEmail =
        userEmail && s.guardianEmail && String(s.guardianEmail).trim().toLowerCase() === userEmail;

      if (byLinkedList || byGuardianRelation || byStudentEmail) {
        if (!matchedMap.has(s.id)) {
          matchedMap.set(s.id, s);
        }
      }
    }
  } catch (err) {
    logger.debug('[guardianScope] Repository lookup error:', err.message);
  }

  return Array.from(matchedMap.values());
}

async function isStudentOwnedByGuardian(user, studentIdOrCode, tenantIdOverride = null) {
  if (!user || !studentIdOrCode) return null;
  const target = String(studentIdOrCode).trim();
  if (!target) return null;
  const students = await getGuardianStudents(user, tenantIdOverride);
  return students.find((s) => s.id === target || s.studentIdCode === target) || null;
}

export default {
  getGuardianStudents,
  isStudentOwnedByGuardian,
};
