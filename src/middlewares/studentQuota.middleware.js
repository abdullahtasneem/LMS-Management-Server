/**
 * Student Quota Guard Middleware
 * Step 27: Enforces tenant student capacity limits before student creation
 */

const studentRepository = require('../repositories/student.repository');
const tenantRepository = require('../repositories/tenant.repository');
const logger = require('../utils/logger');

// Convert digits to Bengali numerals
const toBn = (n) => String(n).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

/**
 * Middleware to check if tenant has reached their maximum student capacity quota.
 * Blocks student creation if max_students_limit > 0 and current active students >= max_students_limit.
 */
async function checkStudentQuota(req, res, next) {
  try {
    const tenant = req.tenant || (req.tenantId ? await tenantRepository.findById(req.tenantId) : null);
    if (!tenant) {
      return next();
    }

    const limit = Number(tenant.maxStudentsLimit !== undefined ? tenant.maxStudentsLimit : (tenant.max_students_limit !== undefined ? tenant.max_students_limit : 0));

    // Limit <= 0 represents unlimited student capacity
    if (limit <= 0) {
      return next();
    }

    // Count active students currently enrolled
    const activeCount = await studentRepository.countActiveStudents(tenant.id);

    if (activeCount >= limit) {
      const quotaAlert = `আপনার প্যাকেজের সর্বোচ্চ শিক্ষার্থী সীমা (${toBn(limit)} জন) পূর্ণ হয়ে গেছে। আরও শিক্ষার্থী যুক্ত করতে অনুগ্রহ করে RizeX সাপোর্টের সাথে যোগাযোগ করে প্যাকেজ আপগ্রেড করুন।`;
      logger.warn(`[StudentQuotaGuard] Quota limit exceeded for tenant ${tenant.name} (${tenant.id}): ${activeCount}/${limit}`);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(403).json({
          success: false,
          code: 'STUDENT_QUOTA_EXCEEDED',
          message: quotaAlert,
          currentStudents: activeCount,
          maxStudentsLimit: limit,
        });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'error',
        message: quotaAlert,
      };
      return res.redirect('/admin/students/admission');
    }

    // Attach quota stats to request for view rendering
    req.studentQuota = {
      current: activeCount,
      limit,
      remaining: Math.max(0, limit - activeCount),
      percentage: Math.min(100, Math.round((activeCount / limit) * 100)),
    };

    next();
  } catch (err) {
    logger.error('Error in checkStudentQuota middleware:', err);
    next(err);
  }
}

module.exports = {
  checkStudentQuota,
};
