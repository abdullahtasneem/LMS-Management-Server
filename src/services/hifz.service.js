/**
 * Hifz Service
 * Coordinates daily Quran memorization tracking (Sabaq, Sabqi, Manzil),
 * progress statistics, and parent SMS notification hooks for Qawmi Madrasas.
 */

const hifzRepository = require('../repositories/hifz.repository');
const studentRepository = require('../repositories/student.repository');
const logger = require('../utils/logger');

class HifzService {
  /**
   * Retrieves daily Hifz tracking sheet for a class/section on a given date
   */
  async getDailyHifzSheet(tenant, { classId, sectionId, date }) {
    return hifzRepository.getDailyHifzSheet(tenant.id, classId, sectionId, date);
  }

  /**
   * Submits or updates daily Hifz logs for enrolled students
   */
  async saveDailyLogs(tenant, { classId, sectionId, date, logs, teacherId }) {
    if (!logs || !Array.isArray(logs)) {
      throw new Error('Hifz logs array is required');
    }
    return hifzRepository.saveDailyHifzLogs(
      tenant.id,
      classId,
      sectionId,
      date,
      logs,
      teacherId || 'Ustad'
    );
  }

  /**
   * Retrieves complete Hifz progression history and statistics for a student
   */
  async getStudentHifzHistory(tenant, studentId) {
    const student = await studentRepository.findByIdWithDetails(tenant.id, studentId);
    if (!student) {
      const error = new Error('Student not found');
      error.status = 404;
      throw error;
    }

    const history = await hifzRepository.getStudentHifzHistory(tenant.id, studentId);

    return {
      student,
      history,
    };
  }
}

module.exports = new HifzService();
