/**
 * Examination Routes
 * Comprehensive routing for Exam Terms, Routines, Admit Cards,
 * Seat Plans, Marks Entry, Tabulation Broadsheet, and Marksheets.
 */

const express = require('express');
const router = express.Router();
const _examController_mod = require('../controllers/exam.controller');

const examController = _examController_mod?.default || _examController_mod;
const _excelController_mod = require('../controllers/excel.controller');

const excelController = _excelController_mod?.default || _excelController_mod;
const { checkPermission } = require('../middlewares/permission.middleware');
const { authorizeRoles } = require('../middlewares/rbac.middleware');

const staffExamViewGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'TEACHER');
const staffExamManageGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'TEACHER');
const adminExamManageGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN');

// --- Dynamic Exam Marking & Subject Component Settings (Step 39) ---
router.get('/settings', staffExamManageGuard, checkPermission('exams.manage'), (req, res, next) => examController.examSettingsPage(req, res, next));
router.post('/settings', staffExamManageGuard, checkPermission('exams.manage'), (req, res, next) => examController.saveExamSettings(req, res, next));
router.post('/subjects/:subjectId/components', staffExamManageGuard, checkPermission('exams.manage'), (req, res, next) => examController.updateSubjectComponents(req, res, next));

// --- Academic Year & Exam Term / Session Manager (Step 36) ---
router.get('/sessions', staffExamViewGuard, (req, res, next) => examController.sessionsPage(req, res, next));
router.post('/sessions/academic-year', adminExamManageGuard, checkPermission('exams.manage'), (req, res, next) => examController.createAcademicSession(req, res, next));
router.post('/sessions/academic-year/:id/update', adminExamManageGuard, checkPermission('exams.manage'), (req, res, next) => examController.updateAcademicSession(req, res, next));
router.post('/sessions/academic-year/:id/set-current', adminExamManageGuard, checkPermission('exams.manage'), (req, res, next) => examController.setCurrentAcademicSession(req, res, next));
router.post('/sessions/presets', adminExamManageGuard, checkPermission('exams.manage'), (req, res, next) => examController.loadStandardPresets(req, res, next));
router.post('/sessions/terms/reorder', adminExamManageGuard, checkPermission('exams.manage'), (req, res, next) => examController.reorderExamTerms(req, res, next));
router.post('/sessions/terms/:id/archive', adminExamManageGuard, checkPermission('exams.manage'), (req, res, next) => examController.archiveExamTerm(req, res, next));
router.delete('/sessions/terms/:id', adminExamManageGuard, checkPermission('exams.manage'), (req, res, next) => examController.safeDeleteExamTerm(req, res, next));

// --- Examination Dashboard & Terms ---
router.get('/', (req, res, next) => examController.index(req, res, next));
router.post('/terms', adminExamManageGuard, (req, res, next) => examController.createExam(req, res, next));
router.put('/terms/:id', adminExamManageGuard, (req, res, next) => examController.updateExam(req, res, next));
router.post('/terms/:id/update', adminExamManageGuard, (req, res, next) => examController.updateExam(req, res, next));
router.delete('/terms/:id', adminExamManageGuard, (req, res, next) => examController.deleteExam(req, res, next));
router.post('/terms/:id/publish', adminExamManageGuard, (req, res, next) => examController.togglePublish(req, res, next));
router.post('/terms/:id/lock', adminExamManageGuard, checkPermission('exams.manage'), (req, res) => examController.toggleResultLock(req, res));

// --- Routine Scheduler ---
router.get('/routine', (req, res, next) => examController.routine(req, res, next));
router.post('/routine', staffExamManageGuard, (req, res, next) => examController.saveRoutine(req, res, next));
router.post('/routine/slot', staffExamManageGuard, checkPermission('exams.manage'), (req, res) => examController.addScheduleSlot(req, res));
router.delete('/routine/:id', staffExamManageGuard, (req, res, next) => examController.deleteRoutine(req, res, next));
router.get('/routine/print', (req, res, next) => examController.printRoutine(req, res, next));

// --- Halls, Invigilation & Incidents (3C-3E) ---
router.get('/halls', staffExamViewGuard, (req, res, next) => examController.hallsPage(req, res, next));
router.post('/halls', adminExamManageGuard, checkPermission('exams.manage'), (req, res) => examController.createHall(req, res));
router.delete('/halls/:id', adminExamManageGuard, checkPermission('exams.manage'), (req, res) => examController.deleteHall(req, res));
router.get('/invigilation', staffExamViewGuard, (req, res, next) => examController.invigilationPage(req, res, next));
router.get('/incidents', staffExamViewGuard, (req, res, next) => examController.incidentsPage(req, res, next));
router.post('/incidents', staffExamManageGuard, checkPermission('exams.manage'), (req, res) => examController.createIncident(req, res));

// --- Admit Cards, Seat Plan & Hall Attendance ---
router.get('/admit-cards', (req, res, next) => examController.bulkAdmitCards(req, res, next));
router.get('/seat-plan', staffExamViewGuard, (req, res, next) => examController.seatPlanStudio(req, res, next));
router.post('/seat-plan/generate', staffExamManageGuard, checkPermission('exams.manage'), (req, res) => examController.generateSeatPlanApi(req, res));
router.post('/seat-plan/save', staffExamManageGuard, checkPermission('exams.manage'), (req, res) => examController.saveSeatPlanApi(req, res));
router.get('/hall-sheet', staffExamViewGuard, (req, res, next) => examController.hallAttendance(req, res, next));

// --- Marks Entry & Automated Grading Engine ---
router.get('/marks-entry', staffExamViewGuard, (req, res, next) => examController.marksEntry(req, res, next));
router.post('/marks-entry', staffExamManageGuard, (req, res, next) => examController.saveMarks(req, res, next));

// --- Tabulation Broadsheet, Marksheet & Merit Lists ---
router.get('/results', staffExamViewGuard, (req, res, next) => examController.resultsHub(req, res, next));
router.post('/results/recalculate', adminExamManageGuard, checkPermission('exams.manage'), (req, res, next) => examController.recalculateResults(req, res, next));
router.get('/results/bulk-print', staffExamViewGuard, (req, res, next) => examController.bulkPrintResults(req, res, next));
router.get('/export-excel', staffExamViewGuard, checkPermission('exams.view'), (req, res, next) => excelController.exportExamTabulation(req, res, next));
router.get('/:examId/export-excel', staffExamViewGuard, checkPermission('exams.view'), (req, res, next) => excelController.exportExamTabulation(req, res, next));
router.get('/tabulation/cumulative', staffExamViewGuard, (req, res, next) => examController.cumulativeTabulation(req, res, next));
router.get('/tabulation', staffExamViewGuard, (req, res, next) => examController.tabulation(req, res, next));
router.get('/marksheet/:studentId', (req, res, next) => examController.marksheet(req, res, next));
router.get('/merit-list', staffExamViewGuard, (req, res, next) => examController.meritList(req, res, next));
router.get('/results/subjects', staffExamViewGuard, (req, res, next) => examController.resultsSubjectsPage(req, res, next));
router.get('/results/transcript', staffExamViewGuard, (req, res, next) => examController.resultsTranscriptPage(req, res, next));

export default router;
