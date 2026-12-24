/**
 * Student Quota Guard Middleware
 * Step 27: Enforces tenant student capacity limits before student creation
 */

import { Request, Response, NextFunction } from 'express';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const _studentRepository_mod = require('../repositories/student.repository');
const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const _tenantRepository_mod = require('../repositories/tenant.repository');
const tenantRepository = _tenantRepository_mod?.default || _tenantRepository_mod;
import logger from '../utils/logger';

const toBn = (n: number | string) =>
  String(n).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

export async function checkStudentQuota(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const tenant =
      req.tenant ||
      (req.tenantId ? await tenantRepository.findById(req.tenantId) : null);
    if (!tenant) {
      return next();
    }

    const limit = Number(
      tenant.maxStudentsLimit !== undefined
        ? tenant.maxStudentsLimit
        : tenant.max_students_limit !== undefined
        ? tenant.max_students_limit
        : 0
    );

    if (limit <= 0) {
      return next();
    }

    const activeCount = await studentRepository.countActiveStudents(tenant.id);

    if (activeCount >= limit) {
      const quotaAlert = `আপনার প্যাকেজের সর্বোচ্চ শিক্ষার্থী সীমা (${toBn(limit)} জন) পূর্ণ হয়ে গেছে। আরও শিক্ষার্থী যুক্ত করতে অনুগ্রহ করে RizeX সাপোর্টের সাথে যোগাযোগ করে প্যাকেজ আপগ্রেড করুন।`;
      logger.warn(
        `[StudentQuotaGuard] Quota limit exceeded for tenant ${tenant.name} (${tenant.id}): ${activeCount}/${limit}`
      );

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(403).json({
          success: false,
          code: 'STUDENT_QUOTA_EXCEEDED',
          message: quotaAlert,
          currentStudents: activeCount,
          maxStudentsLimit: limit,
        });
      }

      if (req.session) {
        req.session.flash = {
          type: 'error',
          message: quotaAlert,
        };
      }
      return res.redirect('/admin/students/admission');
    }

    req.studentQuota = {
      current: activeCount,
      limit,
      remaining: Math.max(0, limit - activeCount),
      percentage: Math.min(100, Math.round((activeCount / limit) * 100)),
    };

    return next();
  } catch (err) {
    logger.error('Error in checkStudentQuota middleware:', err);
    return next(err);
  }
}
