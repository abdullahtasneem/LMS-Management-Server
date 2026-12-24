/**
 * Hifz Repository
 * Specialized Qawmi Madrasa Daily Hifz / Nazera Tracking Engine
 * Manages Sabaq (New Lesson), Sabqi/Amokhta (Recent Revision), and Manzil (Retention).
 */

import BaseRepository from './base.repository';
const _studentRepository_mod = require('./student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Initial seed Hifz logs
const SEED_HIFZ_LOGS = [
  {
    id: 'hifz-log-001',
    tenantId: 'ten-qawmi-004',
    studentId: 'stu-qawmi-001',
    studentName: 'মুহাম্মদ আব্দুল্লাহ আল-মাহমুদ',
    studentIdCode: 'JIDU-2026-0001',
    date: new Date().toISOString().split('T')[0],
    sabaqPara: 19,
    sabaqPageNumber: 382,
    sabaqLinesCount: 16,
    sabaqRating: 'MUMTAZ',
    sabqiPara: 18,
    sabqiPagesCount: 10,
    sabqiRating: 'JAYYID_JIDDAN',
    manzilParaNumber: 8,
    manzilQuarter: 'Full Para (সম্পূর্ণ পারা)',
    manzilRating: 'JAYYID',
    remarks: 'মাশাআল্লাহ! তাজবীদ ও স্বরলিপি নিখুঁত ছিল। পরবর্তী পৃষ্ঠার মাদ্দে মুনফাসিল দেখে আসবে।',
    isParentNotified: true,
  },
  {
    id: 'hifz-log-002',
    tenantId: 'ten-qawmi-004',
    studentId: 'stu-qawmi-002',
    studentName: 'আব্দুর রহমান বিন তারিক',
    studentIdCode: 'JIDU-2026-0002',
    date: new Date().toISOString().split('T')[0],
    sabaqPara: 13,
    sabaqPageNumber: 260,
    sabaqLinesCount: 14,
    sabaqRating: 'JAYYID',
    sabqiPara: 12,
    sabqiPagesCount: 8,
    sabqiRating: 'JAYYID',
    manzilParaNumber: 4,
    manzilQuarter: 'Nisf (অর্ধেক পারা)',
    manzilRating: 'MAQBOOL',
    remarks: 'ইদগামে বাগুন্নাহ এর প্রতি আরও মনোযোগ দিতে হবে। সবকি আরও ভালো করতে হবে।',
    isParentNotified: false,
  },
];

class HifzRepository extends BaseRepository {
  constructor() {
    super('hifzDailyLog');
    this.memoryLogs = [...SEED_HIFZ_LOGS];
  }

  formatDateKey(date) {
    const d = new Date(date || new Date());
    return d.toISOString().split('T')[0];
  }

  /**
   * Retrieves daily Hifz tracking sheet for a class/section on a given date
   */
  async getDailyHifzSheet(tenantId, classId, sectionId, dateInput) {
    const dateStr = this.formatDateKey(dateInput);

    // Get all students enrolled in this section
    const { students } = await studentRepository.findStudents(tenantId, {
      classId,
      sectionId,
      limit: 100,
    });

    const sheet = students.map(student => {
      const activeEnrollment = student.enrollments && student.enrollments[0];
      const rollNumber = activeEnrollment ? activeEnrollment.rollNumber : 1;

      // Find existing log for today
      const existingLog = this.memoryLogs.find(
        log => log.tenantId === tenantId && log.studentId === student.id && log.date === dateStr
      );

      return {
        studentId: student.id,
        studentIdCode: student.studentIdCode,
        fullName: student.user.fullName,
        fullNameBn: student.user.fullNameBn || student.user.fullName,
        avatarUrl: student.user.avatarUrl,
        rollNumber,
        qawmiDetails: student.qawmiDetails || { totalParasMemorized: 0, currentPara: 1 },
        log: existingLog || {
          sabaqPara: (student.qawmiDetails && student.qawmiDetails.currentPara) || 1,
          sabaqPageNumber: 1,
          sabaqLinesCount: 16,
          sabaqRating: 'JAYYID',
          sabqiPara: Math.max(1, ((student.qawmiDetails && student.qawmiDetails.currentPara) || 2) - 1),
          sabqiPagesCount: 10,
          sabqiRating: 'JAYYID',
          manzilParaNumber: 1,
          manzilQuarter: 'Full Para',
          manzilRating: 'JAYYID',
          remarks: '',
          isParentNotified: false,
        },
      };
    });

    sheet.sort((a, b) => a.rollNumber - b.rollNumber);

    return {
      date: dateStr,
      classId,
      sectionId,
      totalStudents: sheet.length,
      students: sheet,
    };
  }

  /**
   * Saves or updates Hifz logs submitted for a Halqa
   */
  async saveDailyHifzLogs(tenantId, classId, sectionId, dateInput, logs, teacherId = 'Teacher') {
    const dateStr = this.formatDateKey(dateInput);
    let count = 0;

    for (const logItem of logs) {
      const studentId = logItem.studentId;
      const index = this.memoryLogs.findIndex(
        l => l.tenantId === tenantId && l.studentId === studentId && l.date === dateStr
      );

      const logRecord = {
        id: index >= 0 ? this.memoryLogs[index].id : `hifz-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        tenantId,
        studentId,
        date: dateStr,
        sabaqPara: parseInt(logItem.sabaqPara, 10) || 1,
        sabaqPageNumber: parseInt(logItem.sabaqPageNumber, 10) || 1,
        sabaqLinesCount: parseInt(logItem.sabaqLinesCount, 10) || 16,
        sabaqRating: logItem.sabaqRating || 'JAYYID',
        sabqiPara: parseInt(logItem.sabqiPara, 10) || 1,
        sabqiPagesCount: parseInt(logItem.sabqiPagesCount, 10) || 5,
        sabqiRating: logItem.sabqiRating || 'JAYYID',
        manzilParaNumber: parseInt(logItem.manzilParaNumber, 10) || 1,
        manzilQuarter: logItem.manzilQuarter || 'Full Para',
        manzilRating: logItem.manzilRating || 'JAYYID',
        remarks: logItem.remarks || '',
        isParentNotified: Boolean(logItem.isParentNotified),
        updatedAt: new Date(),
      };

      if (index >= 0) {
        this.memoryLogs[index] = { ...this.memoryLogs[index], ...logRecord };
      } else {
        logRecord.createdAt = new Date();
        this.memoryLogs.unshift(logRecord);
      }
      count++;
    }

    logger.info(`Saved Hifz logs for ${count} students on ${dateStr} for tenant ${tenantId}`);
    return {
      success: true,
      count,
      date: dateStr,
    };
  }

  /**
   * Retrieves individual student's historical Hifz log history
   */
  async getStudentHifzHistory(tenantId, studentId) {
    const logs = this.memoryLogs.filter(l => l.tenantId === tenantId && l.studentId === studentId);
    logs.sort((a, b) => new Date(b.date) - new Date(a.date));

    // Calculate progression stats
    const totalDaysRecorded = logs.length;
    const totalLines = logs.reduce((sum, l) => sum + (l.sabaqLinesCount || 0), 0);
    const mumtazCount = logs.filter(l => l.sabaqRating === 'MUMTAZ').length;

    return {
      studentId,
      totalDaysRecorded,
      totalLinesMemorized: totalLines,
      mumtazPercentage: totalDaysRecorded > 0 ? Math.round((mumtazCount / totalDaysRecorded) * 100) : 0,
      logs,
    };
  }
}

export default new HifzRepository();
