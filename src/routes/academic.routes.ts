/**
 * Academic Routes
 * CRUD endpoints for Classes/Marhalas, Sections, and Subjects
 * Supports live student counts, safe deletion guards, and teacher assignment.
 */

const express = require('express');
const router = express.Router();
const _academicController_mod = require('../controllers/academic.controller');

const academicController = _academicController_mod?.default || _academicController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');

const academicViewGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'TEACHER');
const academicManageGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN');

// --- Classes & Marhalas ---
router.get('/classes', academicViewGuard, (req, res, next) => academicController.listClasses(req, res, next));
router.post('/classes', academicManageGuard, (req, res, next) => academicController.createClass(req, res, next));
router.put('/classes/:id', academicManageGuard, (req, res, next) => academicController.updateClass(req, res, next));
router.delete('/classes/:id', academicManageGuard, (req, res, next) => academicController.deleteClass(req, res, next));
router.post('/classes/:id/archive', academicManageGuard, (req, res, next) => academicController.archiveClass(req, res, next));
router.get('/api/classes', academicViewGuard, (req, res, next) => academicController.listClassesApi(req, res, next));

// --- Sections ---
router.get('/api/sections', academicViewGuard, (req, res, next) => academicController.listSectionsApi(req, res, next));
router.post('/sections', academicManageGuard, (req, res, next) => academicController.createSection(req, res, next));
router.put('/sections/:id', academicManageGuard, (req, res, next) => academicController.updateSection(req, res, next));
router.delete('/sections/:id', academicManageGuard, (req, res, next) => academicController.deleteSection(req, res, next));

// --- Subjects & Teacher Assignment ---
router.get('/subjects', academicViewGuard, (req, res, next) => academicController.listSubjects(req, res, next));
router.post('/subjects', academicManageGuard, (req, res, next) => academicController.createSubject(req, res, next));
router.put('/subjects/:id', academicManageGuard, (req, res, next) => academicController.updateSubject(req, res, next));
router.delete('/subjects/:id', academicManageGuard, (req, res, next) => academicController.deleteSubject(req, res, next));
router.get('/api/subjects', academicViewGuard, (req, res, next) => academicController.listSubjectsApi(req, res, next));

export default router;
