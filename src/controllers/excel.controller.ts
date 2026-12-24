/**
 * Enterprise Excel (.xlsx / .csv) Export & Bulk Import Controller
 * Strictly tenant-scoped and RBAC-guarded across Students, Attendance, Exams, Accounts, HR, and Super Admin.
 */

const _excelService_mod = require('../services/excelService');


const excelService = _excelService_mod?.default || _excelService_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _attendanceRepository_mod = require('../repositories/attendance.repository');

const attendanceRepository = _attendanceRepository_mod?.default || _attendanceRepository_mod;
const _academicRepository_mod = require('../repositories/academic.repository');

const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
const _examRepository_mod = require('../repositories/exam.repository');

const examRepository = _examRepository_mod?.default || _examRepository_mod;
const _feeRepository_mod = require('../repositories/fee.repository');

const feeRepository = _feeRepository_mod?.default || _feeRepository_mod;
const _expenseRepository_mod = require('../repositories/expense.repository');

const expenseRepository = _expenseRepository_mod?.default || _expenseRepository_mod;
const _payrollRepository_mod = require('../repositories/payroll.repository');

const payrollRepository = _payrollRepository_mod?.default || _payrollRepository_mod;
const _hrRepository_mod = require('../repositories/hr.repository');

const hrRepository = _hrRepository_mod?.default || _hrRepository_mod;
const _tenantRepository_mod = require('../repositories/tenant.repository');

const tenantRepository = _tenantRepository_mod?.default || _tenantRepository_mod;
const { prisma } = require('../config/database');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const CSV_MIME = 'text/csv; charset=utf-8';

function sendSpreadsheetBuffer(res, buffer, baseFilename, format = 'xlsx') {
  const isCsv = format === 'csv';
  const ext = isCsv ? 'csv' : 'xlsx';
  const safeName = String(baseFilename || 'export').replace(/[^a-zA-Z0-9_-]/g, '_');
  res.setHeader('Content-Type', isCsv ? CSV_MIME : XLSX_MIME);
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}.${ext}"`);
  return res.send(Buffer.from(buffer));
}

class ExcelController {
  /**
   * 1. Student Directory Export (GET /admin/students/export-excel)
   */
  async exportStudents(req, res, next) {
    try {
      const tenant = req.tenant;
      const { classId, sectionId, gender, search, orientation, lang, format = 'xlsx', columns } = req.query;
      const { students } = await studentRepository.findStudents(tenant.id, {
        classId: classId || undefined,
        sectionId: sectionId || undefined,
        gender: gender || undefined,
        search: search || undefined,
        limit: 1000,
        page: 1,
      });

      let filtered = students || [];
      if (classId) {
        filtered = filtered.filter((s) => {
          const enr = s.enrollments?.[0];
          return enr && (enr.classId === classId || enr.academicClassId === classId || enr.academicClass?.id === classId);
        });
      }
      if (sectionId) {
        filtered = filtered.filter((s) => {
          const enr = s.enrollments?.[0];
          return enr && (enr.sectionId === sectionId || enr.section?.id === sectionId);
        });
      }

      const selectedCols = Array.isArray(columns)
        ? columns
        : typeof columns === 'string' && columns.trim()
          ? columns.split(',').map((s) => s.trim()).filter(Boolean)
          : null;

      const exportedBy = req.user ? (req.user.fullName || req.user.username) : 'Administrator';
      const buffer = await excelService.buildStudentDirectoryWorkbook(tenant, filtered, {
        columns: selectedCols,
        orientation: orientation || 'auto',
        lang: lang || 'en',
        format,
        exportedBy,
        filterSummary: `Students: ${filtered.length}${classId ? ' | Class Filtered' : ''}${gender ? ` | Gender: ${gender}` : ''}`,
      });

      return sendSpreadsheetBuffer(res, buffer, `${tenant.code || 'EMS'}_Students_Directory`, format);
    } catch (err) {
      logger.error('Error in exportStudents:', err);
      next(err);
    }
  }

  /**
   * 2. Monthly Attendance Matrix Export (GET /admin/attendance/export-excel)
   */
  async exportAttendance(req, res, next) {
    try {
      const tenant = req.tenant;
      const now = new Date();
      const monthParam = req.query.month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const [yearStr, monthStr] = String(monthParam).split('-');
      const year = parseInt(yearStr, 10) || now.getFullYear();
      const month = parseInt(monthStr, 10) || (now.getMonth() + 1);
      const daysInMonth = new Date(year, month, 0).getDate();
      const monthLabel = new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });

      const academicData = await academicRepository.getDashboardData(tenant.id, tenant.instituteType);
      const targetClassId = req.query.classId || academicData.classes?.[0]?.id;
      const targetSectionId = req.query.sectionId || null;

      const clsObj = (academicData.classes || []).find((c) => c.id === targetClassId);
      const secObj = targetSectionId ? (academicData.sections || []).find((s) => s.id === targetSectionId) : null;

      const { students } = await studentRepository.findStudents(tenant.id, { limit: 500, page: 1 });
      let classStudents = (students || []).filter((s) => {
        const enr = s.enrollments?.[0];
        if (!enr) return false;
        const cMatch = !targetClassId || enr.classId === targetClassId || enr.academicClassId === targetClassId;
        const sMatch = !targetSectionId || enr.sectionId === targetSectionId;
        return cMatch && sMatch;
      });
      if (classStudents.length === 0) classStudents = students || [];

      // Collect recorded logs from attendanceRepository if available
      const allLogs = Array.isArray(attendanceRepository.memoryAttendances)
        ? attendanceRepository.memoryAttendances.filter((a) => a.tenantId === tenant.id)
        : [];

      const rows = classStudents.map((s) => {
        const enr = s.enrollments?.[0];
        const days = {};
        let p = 0;
        let a = 0;
        let l = 0;

        for (let d = 1; d <= daysInMonth; d++) {
          const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const rec = allLogs.find((x) => x.studentId === s.id && String(x.date || '').startsWith(dateStr));
          if (rec) {
            const code = rec.status === 'ABSENT' ? 'A' : rec.status === 'LATE' ? 'L' : rec.status === 'HOLIDAY' ? 'H' : 'P';
            days[d] = code;
            if (code === 'P') p++;
            else if (code === 'A') a++;
            else if (code === 'L') l++;
          } else {
            const dow = new Date(year, month - 1, d).getDay();
            days[d] = dow === 5 ? 'H' : (d <= now.getDate() && month === now.getMonth() + 1 && year === now.getFullYear() ? 'P' : '');
            if (days[d] === 'P') p++;
          }
        }
        const totalMarked = p + a + l;
        return {
          rollNumber: enr?.rollNumber || '—',
          studentName: s.user?.fullNameBn || s.user?.fullName || s.studentIdCode,
          days,
          totalPresent: p,
          totalAbsent: a,
          totalLate: l,
          attendancePct: totalMarked > 0 ? Number((((p + l) / totalMarked) * 100).toFixed(1)) : 0,
        };
      });

      const exportedBy = req.user ? (req.user.fullName || req.user.username) : 'Administrator';
      const buffer = await excelService.buildAttendanceMatrixWorkbook(
        tenant,
        {
          monthLabel,
          className: clsObj ? (clsObj.nameBn || clsObj.name) : 'All Classes',
          sectionName: secObj ? (secObj.nameBn || secObj.name) : 'All Sections',
          daysInMonth,
          rows,
        },
        { format: req.query.format || 'xlsx', exportedBy }
      );

      return sendSpreadsheetBuffer(res, buffer, `${tenant.code || 'EMS'}_Attendance_${monthParam}`, req.query.format || 'xlsx');
    } catch (err) {
      logger.error('Error in exportAttendance:', err);
      next(err);
    }
  }

  /**
   * 3. Multi-Tab Exam Tabulation Sheet & Subject Summary (GET /admin/exams/:examId/export-excel)
   */
  async exportExamTabulation(req, res, next) {
    try {
      const tenant = req.tenant;
      const exams = await examRepository.getExams(tenant.id);
      const examId = req.params.examId || req.query.examId || exams[0]?.id;
      const academicData = await academicRepository.getDashboardData(tenant.id, tenant.instituteType);
      const classId = req.query.classId || academicData.classes?.[academicData.classes.length - 1]?.id || academicData.classes?.[0]?.id;

      const tabData = await examRepository.calculateClassResults(tenant.id, {
        examId,
        classId,
        instituteType: tenant.instituteType,
      });

      const clsObj = (academicData.classes || []).find((c) => c.id === classId);
      const exportedBy = req.user ? (req.user.fullName || req.user.username) : 'Administrator';
      const buffer = await excelService.buildExamTabulationWorkbook(
        tenant,
        {
          examTitle: tabData.exam?.title || tabData.exam?.titleEn || 'Examination Results',
          className: clsObj ? (clsObj.nameBn || clsObj.name) : classId,
          broadsheet: tabData.broadsheet || [],
          subjects: tabData.subjects || [],
        },
        { format: req.query.format || 'xlsx', exportedBy }
      );

      return sendSpreadsheetBuffer(res, buffer, `${tenant.code || 'EMS'}_Tabulation_${examId || 'Exam'}`, req.query.format || 'xlsx');
    } catch (err) {
      logger.error('Error in exportExamTabulation:', err);
      next(err);
    }
  }

  /**
   * 4. Accounts, Fee Collection, Defaulters & Payroll Export (GET /admin/accounts/export-excel)
   */
  async exportAccounts(req, res, next) {
    try {
      const tenant = req.tenant;
      const ledger = String(req.query.ledger || 'ALL').toUpperCase();
      const format = req.query.format || 'xlsx';

      const [invoiceRes, vouchers, balanceSheet, payroll] = await Promise.all([
        feeRepository.findInvoices(tenant.id, {}),
        expenseRepository.findVouchers(tenant.id, {}),
        expenseRepository.getBalanceSheet(tenant.id, feeRepository),
        payrollRepository.findSalarySheets(tenant.id, {}),
      ]);

      const invoices = Array.isArray(invoiceRes) ? invoiceRes : (invoiceRes?.invoices || []);
      const expenses = Array.isArray(vouchers) ? vouchers : (vouchers?.vouchers || []);
      const salarySheets = Array.isArray(payroll) ? payroll : (payroll?.sheets || []);

      const exportedBy = req.user ? (req.user.fullName || req.user.username) : 'Accountant';
      const buffer = await excelService.buildAccountsWorkbook(
        tenant,
        {
          invoices,
          expenses,
          payroll: salarySheets,
          balanceSummary: balanceSheet?.summary || balanceSheet || {},
        },
        { ledger, format, exportedBy }
      );

      return sendSpreadsheetBuffer(res, buffer, `${tenant.code || 'EMS'}_Accounts_${ledger}`, format);
    } catch (err) {
      logger.error('Error in exportAccounts:', err);
      next(err);
    }
  }

  /**
   * 5. HR & Staff Directory Export (GET /admin/hr/staff/export-excel)
   */
  async exportHrStaff(req, res, next) {
    try {
      const tenant = req.tenant;
      const staffList = await hrRepository.listStaff(tenant.id, {
        category: req.query.category || 'ALL',
        status: req.query.status || 'ALL',
      });
      const exportedBy = req.user ? (req.user.fullName || req.user.username) : 'HR Admin';
      const buffer = await excelService.buildHrStaffWorkbook(tenant, staffList, {
        format: req.query.format || 'xlsx',
        exportedBy,
      });

      return sendSpreadsheetBuffer(res, buffer, `${tenant.code || 'EMS'}_HR_Staff_Directory`, req.query.format || 'xlsx');
    } catch (err) {
      logger.error('Error in exportHrStaff:', err);
      next(err);
    }
  }

  /**
   * 6. Super Admin SaaS Tenants & Revenue Export (GET /super-admin/tenants/export-excel)
   */
  async exportSuperAdminTenants(req, res, next) {
    try {
      const [tenants, revenue] = await Promise.all([
        tenantRepository.findAllTenants(),
        tenantRepository.getPlatformRevenueStats(),
      ]);
      const exportedBy = req.user ? (req.user.fullName || req.user.username) : 'Super Admin';
      const buffer = await excelService.buildSuperAdminTenantsWorkbook(tenants || [], revenue || {}, {
        format: req.query.format || 'xlsx',
        exportedBy,
      });

      return sendSpreadsheetBuffer(res, buffer, 'RizeX_SaaS_Tenants_Revenue', req.query.format || 'xlsx');
    } catch (err) {
      logger.error('Error in exportSuperAdminTenants:', err);
      next(err);
    }
  }

  /**
   * 7A. Render Bulk Excel Import Wizard UI (GET /admin/excel/import)
   */
  async importWizardPage(req, res, next) {
    try {
      const tenant = req.tenant;
      const [academicData, exams, activeStudentsCount] = await Promise.all([
        academicRepository.getDashboardData(tenant.id, tenant.instituteType),
        examRepository.getExams(tenant.id),
        studentRepository.countActiveStudents(tenant.id),
      ]);

      res.render('admin/excel/import', {
        layout: 'layouts/main',
        title: `বাল্ক এক্সেল ইম্পোর্ট উইজার্ড - ${tenant.nameBn || tenant.name}`,
        activeMenu: 'excel-import',
        tenant,
        classes: academicData.classes || [],
        subjects: academicData.subjects || [],
        exams: exams || [],
        activeStudentsCount,
        maxStudentsLimit: Number(tenant.maxStudentsLimit || 0),
      });
    } catch (err) {
      logger.error('Error in importWizardPage:', err);
      next(err);
    }
  }

  /**
   * 7B. Download Sample Excel Import Template (GET /admin/excel/import/template)
   */
  async downloadImportTemplate(req, res, next) {
    try {
      const tenant = req.tenant;
      const type = String(req.query.type || 'STUDENTS').toUpperCase();
      const academicData = await academicRepository.getDashboardData(tenant.id, tenant.instituteType);

      const buffer = await excelService.buildImportSampleTemplate(type, {
        classes: academicData.classes || [],
        subjects: academicData.subjects || [],
      });

      return sendSpreadsheetBuffer(res, buffer, `Sample_Import_${type}`, 'xlsx');
    } catch (err) {
      logger.error('Error in downloadImportTemplate:', err);
      next(err);
    }
  }

  /**
   * 7C. Parse & Validate Uploaded Excel File (POST /admin/excel/import/preview)
   */
  async previewImport(req, res) {
    try {
      const tenant = req.tenant;
      const type = String(req.body.type || req.query.type || 'STUDENTS').toUpperCase();
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ success: false, message: 'অনুগ্রহ করে একটি বৈধ .xlsx ফাইল আপলোড করুন।' });
      }

      const [academicData, studentRes, staffList, activeCount] = await Promise.all([
        academicRepository.getDashboardData(tenant.id, tenant.instituteType),
        studentRepository.findStudents(tenant.id, { limit: 1000, page: 1 }),
        hrRepository.listStaff(tenant.id, { status: 'ALL' }),
        studentRepository.countActiveStudents(tenant.id),
      ]);

      const existingStudentCodes = new Set((studentRes.students || []).map((s) => s.studentIdCode).filter(Boolean));
      const existingRolls = new Set(
        (studentRes.students || [])
          .map((s) => {
            const enr = s.enrollments?.[0];
            return enr ? `${enr.classId}:${enr.rollNumber}` : null;
          })
          .filter(Boolean)
      );
      const existingEmployeeIds = new Set((staffList || []).map((st) => st.employeeId).filter(Boolean));

      const validation = await excelService.parseAndValidateImportBuffer(req.file.buffer, type, {
        existingStudentCodes,
        existingRolls,
        existingEmployeeIds,
        classes: academicData.classes || [],
        subjects: academicData.subjects || [],
        maxStudentsLimit: Number(tenant.maxStudentsLimit || 0),
        currentStudentCount: activeCount,
      });

      return res.json({ success: true, ...validation });
    } catch (err) {
      logger.error('Error in previewImport:', err);
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  /**
   * 7D. Commit Validated Import Rows Inside Safe Transaction (POST /admin/excel/import/commit)
   */
  async commitImport(req, res) {
    try {
      const tenant = req.tenant;
      const type = String(req.body.type || 'STUDENTS').toUpperCase();
      const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
      const validRows = rows.filter((r) => r && r.valid !== false && r.data);

      if (validRows.length === 0) {
        return res.status(400).json({ success: false, message: 'ইম্পোর্ট করার জন্য কোনো বৈধ রো পাওয়া যায়নি।' });
      }

      // Strictly enforce tenant student capacity quota before committing
      if (type === 'STUDENTS' && Number(tenant.maxStudentsLimit) > 0) {
        const currentCount = await studentRepository.countActiveStudents(tenant.id);
        const remaining = Math.max(0, Number(tenant.maxStudentsLimit) - currentCount);
        if (validRows.length > remaining) {
          return res.status(403).json({
            success: false,
            code: 'STUDENT_QUOTA_EXCEEDED',
            message: `শিক্ষার্থী কোটা সীমা অতিক্রম করেছে! অবশিষ্ট আসন: ${remaining} টি, কিন্তু ইম্পোর্ট করার চেষ্টা হচ্ছে ${validRows.length} টি।`,
          });
        }
      }

      const executeBatch = async () => {
        let importedCount = 0;
        if (type === 'STUDENTS') {
          for (const item of validRows) {
            const d = item.data;
            await studentRepository.createAdmission(tenant.id, {
              studentIdCode: d.studentIdCode,
              fullName: d.fullName,
              fullNameBn: d.fullNameBn || d.fullName,
              classId: d.classId,
              className: d.className,
              sectionName: d.sectionName || 'A',
              rollNumber: d.rollNumber || 1,
              gender: d.gender || 'MALE',
              fatherName: d.fatherName || 'Guardian',
              emergencyPhone: d.guardianPhone || '',
              dateOfBirth: d.dateOfBirth || '2012-01-01',
              customMonthlyFee: d.customMonthlyFee || 1500,
            });
            importedCount++;
          }
        } else if (type === 'STAFF') {
          for (const item of validRows) {
            const d = item.data;
            await hrRepository.createStaff(tenant.id, {
              employeeId: d.employeeId,
              fullName: d.fullName,
              fullNameBn: d.fullNameBn || d.fullName,
              category: d.category || 'TEACHING',
              designation: d.designation || 'Teacher',
              phone: d.phone || '',
              email: d.email || '',
              basicSalary: d.basicSalary || 18000,
              gender: d.gender || 'MALE',
              hasSystemAccess: false,
            });
            importedCount++;
          }
        } else if (type === 'MARKS') {
          const examId = req.body.examId;
          const classId = req.body.classId;
          if (!examId || !classId) {
            throw new Error('নম্বর ইম্পোর্ট করার জন্য Exam এবং Class নির্বাচন করুন।');
          }
          const bySubject = {};
          for (const item of validRows) {
            const d = item.data;
            const st = await studentRepository.findByStudentIdCode(tenant.id, d.studentIdCode);
            if (!st) continue;
            if (!bySubject[d.subjectId]) bySubject[d.subjectId] = [];
            bySubject[d.subjectId].push({
              studentId: st.id,
              cqMarks: Number(d.cqMarks || 0),
              mcqMarks: Number(d.mcqMarks || 0),
              practicalMarks: Number(d.practicalMarks || 0),
              isAbsent: Boolean(d.isAbsent),
            });
          }
          for (const [subjectId, marksList] of Object.entries(bySubject)) {
            await examRepository.saveBatchMarks(tenant.id, { examId, classId, subjectId, marksList });
            importedCount += marksList.length;
          }
        }
        return importedCount;
      };

      let importedCount = 0;
      if (process.env.DB_DISABLED !== 'true' && prisma && typeof prisma.$transaction === 'function') {
        importedCount = await prisma.$transaction(async () => executeBatch());
      } else {
        importedCount = await executeBatch();
      }

      return res.json({
        success: true,
        importedCount,
        type,
        message: `সফলভাবে ${importedCount} টি রেকর্ড ইম্পোর্ট করা হয়েছে!`,
      });
    } catch (err) {
      logger.error('Error in commitImport:', err);
      return res.status(400).json({ success: false, message: err.message });
    }
  }
}

export default new ExcelController();
