/**
 * Cron Job Scheduler
 * Automated background tasks using node-cron:
 * 1. Daily 9:00 AM Fee Defaulters Checker
 * 2. Daily 11:30 AM Absentee Attendance Check
 */

const cron = require('node-cron');
const _feeRepository_mod = require('../repositories/fee.repository');

const feeRepository = _feeRepository_mod?.default || _feeRepository_mod;
const _tenantRepository_mod = require('../repositories/tenant.repository');

const tenantRepository = _tenantRepository_mod?.default || _tenantRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const { resolveStudentRecipientPhone } = require('../utils/phoneFormatter');
const _eventDispatcher_mod = require('./eventDispatcher');

const eventDispatcher = _eventDispatcher_mod?.default || _eventDispatcher_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class CronService {
  constructor() {
    this.jobs = [];
    this.isRunning = false;
  }

  /**
   * Initialize all automated cron jobs
   */
  start() {
    if (this.isRunning) return;

    logger.info('[Cron Service] Starting automated EMS background scheduler...');

    // 1. Fee Defaulter Checker - Everyday at 9:00 AM (Dhaka Time)
    // Runs at '0 9 * * *'
    const feeDefaulterJob = cron.schedule('0 9 * * *', async () => {
      logger.info('[Cron: Fee Defaulter Checker] Running scheduled check...');
      await this.checkAllTenantsFeeDefaulters();
    });
    this.jobs.push(feeDefaulterJob);

    this.isRunning = true;
    logger.info('[Cron Service] Active scheduled jobs registered successfully.');
  }

  /**
   * Stop all active cron tasks
   */
  stop() {
    this.jobs.forEach((j) => j.stop());
    this.jobs = [];
    this.isRunning = false;
    logger.info('[Cron Service] Stopped all scheduled background jobs.');
  }

  /**
   * Iterate all active tenants and trigger defaulter checks
   */
  async checkAllTenantsFeeDefaulters() {
    const tenants = await tenantRepository.listAll();
    let totalRemindersFired = 0;

    for (const t of tenants) {
      const count = await this.triggerFeeDefaulterCheck(t.id);
      totalRemindersFired += count;
    }

    return { totalRemindersFired };
  }

  /**
   * Scan single tenant for unpaid/partial invoices due soon or overdue
   * @param {string} tenantId
   * @returns {Promise<number>} count of reminders dispatched
   */
  async triggerFeeDefaulterCheck(tenantId) {
    try {
      const result = await feeRepository.findInvoices(tenantId, { limit: 100 });
      const invoices = result.invoices || [];
      const now = new Date();
      let dispatchedCount = 0;

      for (const inv of invoices) {
        // Only target unpaid or partially paid invoices with positive due balance
        if ((inv.status === 'UNPAID' || inv.status === 'PARTIAL' || inv.status === 'OVERDUE') && inv.dueBalance > 0) {
          const dueDate = new Date(inv.dueDate);
          const diffDays = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24));

          // Target invoices that are overdue (diffDays < 0) or due within the next 3 days (0 <= diffDays <= 3)
          if (diffDays <= 3) {
            const daysOverdue = diffDays < 0 ? Math.abs(diffDays) : 0;
            const baseUrl = process.env.BASE_URL || 'http://localhost:3000';

            let guardianPhone = inv.guardianPhone;
            if (!guardianPhone && inv.studentId) {
              try {
                const student = await studentRepository.findByIdWithDetails(tenantId, inv.studentId);
                guardianPhone = resolveStudentRecipientPhone(student, { target: 'GUARDIAN' });
              } catch (err) {
                logger.warn(`Could not resolve guardian phone for defaulter invoice ${inv.id}:`, err.message);
              }
            }

            eventDispatcher.dispatch('fee.defaulter_reminder', tenantId, {
              invoiceId: inv.id,
              invoiceNumber: inv.invoiceNumber,
              studentId: inv.studentId,
              studentName: inv.studentNameBn || inv.studentName,
              className: inv.className,
              roll: inv.rollNumber,
              dueBalance: inv.dueBalance,
              dueDate: dueDate.toISOString().split('T')[0],
              daysOverdue,
              guardianPhone: guardianPhone || null,
              paymentUrl: `${baseUrl}/payment/checkout/${inv.id}`,
            });

            dispatchedCount++;
          }
        }
      }

      logger.info(`[Fee Defaulter Check] Dispatched ${dispatchedCount} reminders for tenant: ${tenantId}`);
      return dispatchedCount;
    } catch (err) {
      logger.error(`Error checking fee defaulters for tenant ${tenantId}:`, err);
      return 0;
    }
  }
}

export default new CronService();
