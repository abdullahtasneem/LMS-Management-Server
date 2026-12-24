/**
 * HR, Teaching & Non-Teaching Staff Management Routes
 * Step 28: Comprehensive HR Module with On-Demand Software Access Provisioning
 */

const express = require('express');
const router = express.Router();
const _hrController_mod = require('../controllers/hr.controller');

const hrController = _hrController_mod?.default || _hrController_mod;
const _payrollController_mod = require('../controllers/payroll.controller');

const payrollController = _payrollController_mod?.default || _payrollController_mod;
const _excelController_mod = require('../controllers/excel.controller');

const excelController = _excelController_mod?.default || _excelController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');
const { checkPermission } = require('../middlewares/permission.middleware');

// 1. Staff Directory & CRUD
router.get('/', checkPermission('hr.view'), (req, res, next) => hrController.index(req, res, next));
router.get('/staff', checkPermission('hr.view'), (req, res, next) => hrController.index(req, res, next));
router.get('/staff/export-excel', checkPermission('hr.view'), (req, res, next) => excelController.exportHrStaff(req, res, next));
router.post('/staff', checkPermission('hr.manage'), (req, res, next) => hrController.store(req, res, next));
router.get('/staff/:id', checkPermission('hr.view'), (req, res, next) => hrController.profile(req, res, next));
router.put('/staff/:id', checkPermission('hr.manage'), (req, res, next) => hrController.update(req, res, next));
router.post('/staff/:id/update', checkPermission('hr.manage'), (req, res, next) => hrController.update(req, res, next));
router.delete('/staff/:id', checkPermission('hr.manage'), (req, res, next) => hrController.delete(req, res, next));
router.post('/staff/:id/delete', checkPermission('hr.manage'), (req, res, next) => hrController.delete(req, res, next));

// 2. On-Demand Software Login Access Provisioning & Unified Role Control (Exclusively for Institute Admin / Super Admin)
router.post('/staff/:id/grant-access', checkPermission('hr.manage'), (req, res, next) => hrController.grantAccess(req, res, next));
router.post('/staff/:id/revoke-access', checkPermission('hr.manage'), (req, res, next) => hrController.revokeAccess(req, res, next));
router.post('/staff/:id/manage-access', checkPermission('hr.manage'), (req, res, next) => hrController.manageAccess(req, res, next));
router.post('/staff/:id/reset-password', checkPermission('hr.manage'), (req, res, next) => hrController.resetPassword(req, res, next));

// 3. Staff Credentials & Printable Documents
router.get('/staff/:id/id-card', checkPermission('hr.view'), (req, res, next) => hrController.idCard(req, res, next));
router.get('/staff/:id/appointment-letter', checkPermission('hr.view'), (req, res, next) => hrController.appointmentLetter(req, res, next));
router.get('/staff/:id/experience-letter', checkPermission('hr.view'), (req, res, next) => hrController.experienceLetter(req, res, next));

// 4. Staff Daily Attendance
router.get('/attendance', checkPermission('hr.view'), (req, res, next) => hrController.attendance(req, res, next));
router.post('/attendance', checkPermission('hr.manage'), (req, res, next) => hrController.saveAttendance(req, res, next));

// 5. Leave Management System
router.get('/leaves', checkPermission('hr.view'), (req, res, next) => hrController.leaves(req, res, next));
router.post('/leaves', checkPermission('hr.manage'), (req, res, next) => hrController.applyLeave(req, res, next));
router.post('/leaves/:id/status', checkPermission('hr.manage'), (req, res, next) => hrController.updateLeaveStatus(req, res, next));

// 6. Automated Payroll & Salary Sheet (Direct access through HR menu)
router.get('/payroll', checkPermission('payroll.view'), (req, res, next) => payrollController.index(req, res, next));
router.post('/payroll/generate', checkPermission('payroll.manage'), (req, res, next) => payrollController.generate(req, res, next));
router.post('/payroll/:id/disburse', checkPermission('payroll.manage'), (req, res, next) => payrollController.disburse(req, res, next));
router.get('/payroll/:id/payslip', checkPermission('payroll.view'), (req, res, next) => payrollController.payslip(req, res, next));

export default router;
