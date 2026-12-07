const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendance.controller');
const excelController = require('../controllers/excel.controller');
const { checkPermission } = require('../middlewares/permission.middleware');

router.get('/export-excel', checkPermission('attendance.view'), (req, res, next) => excelController.exportAttendance(req, res, next));
router.get('/', (req, res, next) => attendanceController.index(req, res, next));
router.post('/', (req, res, next) => attendanceController.save(req, res, next));
router.get('/overview', (req, res, next) => attendanceController.overview(req, res, next));

module.exports = router;
