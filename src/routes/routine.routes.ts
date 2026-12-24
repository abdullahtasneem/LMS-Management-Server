const express = require('express');
const router = express.Router();
const _routineController_mod = require('../controllers/routine.controller');

const routineController = _routineController_mod?.default || _routineController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');

const viewGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'TEACHER', 'STUDENT', 'PARENT', 'GUARDIAN');
const manageGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'TEACHER');

router.get('/', viewGuard, (req, res, next) => routineController.weeklyMatrix(req, res, next));
router.get('/print', viewGuard, (req, res, next) => routineController.printWeekly(req, res, next));
router.post('/slots', manageGuard, (req, res) => routineController.saveSlot(req, res));
router.delete('/slots/:id', manageGuard, (req, res) => routineController.deleteSlot(req, res));
router.post('/auto-fill', manageGuard, (req, res) => routineController.autoFill(req, res));
router.post('/periods', manageGuard, (req, res) => routineController.saveCustomPeriods(req, res));
router.post('/publish', manageGuard, (req, res) => routineController.publish(req, res));

router.get('/universal', viewGuard, (req, res, next) => routineController.universal(req, res, next));
router.post('/universal', manageGuard, (req, res) => routineController.universalAction(req, res));

router.get('/workload', manageGuard, (req, res, next) => routineController.workload(req, res, next));

router.get('/topics', viewGuard, (req, res, next) => routineController.topics(req, res, next));
router.post('/topics', manageGuard, (req, res) => routineController.saveTopics(req, res));

router.get('/full-year', manageGuard, (req, res, next) => routineController.fullYear(req, res, next));
router.post('/full-year/deploy', manageGuard, (req, res) => routineController.deployFullYear(req, res));

router.get('/holidays', viewGuard, (req, res, next) => routineController.holidays(req, res, next));
router.post('/holidays', manageGuard, (req, res) => routineController.createHoliday(req, res));
router.delete('/holidays/:id', manageGuard, (req, res) => routineController.deleteHoliday(req, res));

export default router;
