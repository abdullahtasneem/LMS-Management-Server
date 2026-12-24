const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const _syllabusController_mod = require('../controllers/syllabus.controller');

const syllabusController = _syllabusController_mod?.default || _syllabusController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');

const uploadDir = path.join(__dirname, '../../public/uploads/syllabus');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({ dest: uploadDir, limits: { fileSize: 15 * 1024 * 1024 } });

const viewGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'TEACHER', 'STUDENT', 'PARENT', 'GUARDIAN');
const manageGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'TEACHER');

router.get('/', viewGuard, (req, res, next) => syllabusController.index(req, res, next));
router.get('/:planId/print', viewGuard, (req, res, next) => syllabusController.printHandbook(req, res, next));
router.get('/:planId/csv', viewGuard, (req, res, next) => syllabusController.exportCsv(req, res, next));

router.post('/smart-generate', manageGuard, (req, res) => syllabusController.smartGenerate(req, res));
router.post('/plans', manageGuard, (req, res) => syllabusController.createPlan(req, res));
router.post('/subjects', manageGuard, (req, res) => syllabusController.addSubject(req, res));
router.post('/chapters', manageGuard, (req, res) => syllabusController.addChapter(req, res));
router.post('/chapters/:chapterId/toggle', manageGuard, (req, res) => syllabusController.toggleChapter(req, res));
router.post('/:planId/lock', manageGuard, (req, res) => syllabusController.toggleLock(req, res));
router.post('/:planId/clone', manageGuard, (req, res) => syllabusController.clonePlan(req, res));
router.post('/:planId/sync-teachers', manageGuard, (req, res) => syllabusController.syncTeachers(req, res));
router.post('/:planId/publish-notice', manageGuard, (req, res) => syllabusController.publishNotice(req, res));
router.post('/:planId/resources', manageGuard, upload.single('file'), (req, res) => syllabusController.addResource(req, res));

export default router;
