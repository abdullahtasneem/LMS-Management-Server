const express = require('express');
const router = express.Router();
const _studentLeaveController_mod = require('../controllers/studentLeave.controller');

const studentLeaveController = _studentLeaveController_mod?.default || _studentLeaveController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');

const ALL_PORTAL_ROLES = ['SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'ACCOUNTANT', 'LIBRARIAN', 'STAFF', 'TEACHER', 'STUDENT', 'PARENT', 'GUARDIAN'];
const STAFF_ROLES = ['SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'ACCOUNTANT', 'LIBRARIAN', 'STAFF', 'TEACHER'];
const TEACHER_OR_ADMIN = ['SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'TEACHER'];

router.get('/', authorizeRoles(...ALL_PORTAL_ROLES), (req, res, next) => studentLeaveController.index(req, res, next));
router.post('/policy', authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN'), (req, res) => studentLeaveController.savePolicy(req, res));
router.post('/request', authorizeRoles(...ALL_PORTAL_ROLES), (req, res) => studentLeaveController.submit(req, res));
router.post('/:id/teacher-action', authorizeRoles(...TEACHER_OR_ADMIN), (req, res) => studentLeaveController.teacherAction(req, res));
// Any staff member designated by Institute Admin (or senior admin) can hit senior-decision; never GUARDIAN/STUDENT!
router.post('/:id/senior-decision', authorizeRoles(...STAFF_ROLES), (req, res) => studentLeaveController.seniorDecision(req, res));
router.post('/:id/cancel', authorizeRoles(...ALL_PORTAL_ROLES), (req, res) => studentLeaveController.cancel(req, res));

export default router;
