const express = require('express');
const router = express.Router();
const _attendanceController_mod = require('../controllers/attendance.controller');

const attendanceController = _attendanceController_mod?.default || _attendanceController_mod;
const _excelController_mod = require('../controllers/excel.controller');

const excelController = _excelController_mod?.default || _excelController_mod;
const _shiftAdminController_mod = require('../controllers/shiftAdmin.controller');

const shiftAdminController = _shiftAdminController_mod?.default || _shiftAdminController_mod;
const { checkPermission } = require('../middlewares/permission.middleware');

const canView = checkPermission('attendance.view');
const canManage = checkPermission('attendance.mark');

router.get('/export-excel', canView, (req, res, next) => excelController.exportAttendance(req, res, next));
router.get('/', (req, res, next) => attendanceController.index(req, res, next));
router.post('/', (req, res, next) => attendanceController.save(req, res, next));
router.get('/overview', (req, res, next) => attendanceController.overview(req, res, next));

// ── Dynamic Shift Engine (/admin/attendance/shifts) ──────────────────────────
router.get('/shifts', canView, (req, res, next) => shiftAdminController.shiftsPage(req, res, next));
router.post('/shifts', canManage, (req, res, next) => shiftAdminController.createShift(req, res, next));
router.post('/shifts/:id/update', canManage, (req, res, next) => shiftAdminController.updateShift(req, res, next));
router.put('/shifts/:id', canManage, (req, res, next) => shiftAdminController.updateShift(req, res, next));
router.post('/shifts/:id/delete', canManage, (req, res, next) => shiftAdminController.deleteShift(req, res, next));
router.delete('/shifts/:id', canManage, (req, res, next) => shiftAdminController.deleteShift(req, res, next));

// ── Shift Assignments ────────────────────────────────────────────────────────
router.post('/shift-assignments', canManage, (req, res, next) => shiftAdminController.createAssignment(req, res, next));
router.post('/shift-assignments/:id/delete', canManage, (req, res, next) => shiftAdminController.deleteAssignment(req, res, next));
router.delete('/shift-assignments/:id', canManage, (req, res, next) => shiftAdminController.deleteAssignment(req, res, next));

// ── Biometric Device Registry (/admin/attendance/devices) ───────────────────
router.get('/devices', canView, (req, res, next) => shiftAdminController.devicesPage(req, res, next));
router.post('/devices', canManage, (req, res, next) => shiftAdminController.createDevice(req, res, next));
router.post('/devices/:id/update', canManage, (req, res, next) => shiftAdminController.updateDevice(req, res, next));
router.put('/devices/:id', canManage, (req, res, next) => shiftAdminController.updateDevice(req, res, next));
router.post('/devices/:id/delete', canManage, (req, res, next) => shiftAdminController.deleteDevice(req, res, next));
router.delete('/devices/:id', canManage, (req, res, next) => shiftAdminController.deleteDevice(req, res, next));
router.post('/devices/:id/toggle', canManage, (req, res, next) => shiftAdminController.toggleDevice(req, res, next));
router.post('/devices/:id/regenerate-secret', canManage, (req, res, next) => shiftAdminController.regenerateSecret(req, res, next));
router.post('/devices/simulate-punch', canManage, (req, res, next) => shiftAdminController.simulatePunch(req, res, next));
router.get('/devices/recent-logs', canView, (req, res, next) => shiftAdminController.recentLogs(req, res, next));

export default router;