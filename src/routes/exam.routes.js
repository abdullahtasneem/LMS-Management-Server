/**
 * Examination Routes
 * Comprehensive routing for Exam Terms, Routines, Admit Cards,
 * Seat Plans, Marks Entry, Tabulation Broadsheet, and Marksheets.
 */

const express = require('express');
const router = express.Router();
const examController = require('../controllers/exam.controller');
const excelController = require('../controllers/excel.controller');
const { checkPermission } = require('../middlewares/permission.middleware');

// --- Dynamic Exam Marking & Subject Component Settings (Step 39) ---
router.get('/settings', checkPermission('exams.manage'), (req, res, next) => examController.examSettingsPage(req, res, next));
router.post('/settings', checkPermission('exams.manage'), (req, res, next) => examController.saveExamSettings(req, res, next));
router.post('/subjects/:subjectId/components', checkPermission('exams.manage'), (req, res, next) => examController.updateSubjectComponents(req, res, next));

// --- Academic Year & Exam Term / Session Manager (Step 36) ---
router.get('/sessions', (req, res, next) => examController.sessionsPage(req, res, next));
router.post('/sessions/academic-year', checkPermission('exams.manage'), (req, res, next) => examController.createAcademicSession(req, res, next));
router.post('/sessions/academic-year/:id/update', checkPermission('exams.manage'), (req, res, next) => examController.updateAcademicSession(req, res, next));
router.post('/sessions/academic-year/:id/set-current', checkPermission('exams.manage'), (req, res, next) => examController.setCurrentAcademicSession(req, res, next));
router.post('/sessions/presets', checkPermission('exams.manage'), (req, res, next) => examController.loadStandardPresets(req, res, next));
router.post('/sessions/terms/reorder', checkPermission('exams.manage'), (req, res, next) => examController.reorderExamTerms(req, res, next));
router.post('/sessions/terms/:id/archive', checkPermission('exams.manage'), (req, res, next) => examController.archiveExamTerm(req, res, next));
router.delete('/sessions/terms/:id', checkPermission('exams.manage'), (req, res, next) => examController.safeDeleteExamTerm(req, res, next));

// --- Examination Dashboard & Terms ---
router.get('/', (req, res, next) => examController.index(req, res, next));
router.post('/terms', (req, res, next) => examController.createExam(req, res, next));
router.put('/terms/:id', (req, res, next) => examController.updateExam(req, res, next));
router.post('/terms/:id/update', (req, res, next) => examController.updateExam(req, res, next));
router.delete('/terms/:id', (req, res, next) => examController.deleteExam(req, res, next));
router.post('/terms/:id/publish', (req, res, next) => examController.togglePublish(req, res, next));
router.post('/terms/:id/lock', checkPermission('exams.manage'), (req, res) => examController.toggleResultLock(req, res));

// --- Routine Scheduler ---
router.get('/routine', (req, res, next) => examController.routine(req, res, next));
router.post('/routine', (req, res, next) => examController.saveRoutine(req, res, next));
router.post('/routine/slot', checkPermission('exams.manage'), (req, res) => examController.addScheduleSlot(req, res));
router.delete('/routine/:id', (req, res, next) => examController.deleteRoutine(req, res, next));
router.get('/routine/print', (req, res, next) => examController.printRoutine(req, res, next));

// --- Halls, Invigilation & Incidents (3C-3E) ---
router.get('/halls', (req, res, next) => examController.hallsPage(req, res, next));
router.post('/halls', checkPermission('exams.manage'), (req, res) => examController.createHall(req, res));
router.delete('/halls/:id', checkPermission('exams.manage'), (req, res) => examController.deleteHall(req, res));
router.get('/invigilation', (req, res, next) => examController.invigilationPage(req, res, next));
router.get('/incidents', (req, res, next) => examController.incidentsPage(req, res, next));
router.post('/incidents', checkPermission('exams.manage'), (req, res) => examController.createIncident(req, res));

// --- Admit Cards, Seat Plan & Hall Attendance ---
router.get('/admit-cards', (req, res, next) => examController.bulkAdmitCards(req, res, next));
router.get('/seat-plan', (req, res, next) => examController.seatPlanStudio(req, res, next));
router.post('/seat-plan/generate', checkPermission('exams.manage'), (req, res) => examController.generateSeatPlanApi(req, res));
router.post('/seat-plan/save', checkPermission('exams.manage'), (req, res) => examController.saveSeatPlanApi(req, res));
router.get('/hall-sheet', (req, res, next) => examController.hallAttendance(req, res, next));

// --- Marks Entry & Automated Grading Engine ---
router.get('/marks-entry', (req, res, next) => examController.marksEntry(req, res, next));
router.post('/marks-entry', (req, res, next) => examController.saveMarks(req, res, next));

// --- Tabulation Broadsheet, Marksheet & Merit Lists ---
router.get('/results', (req, res, next) => examController.resultsHub(req, res, next));
router.post('/results/recalculate', checkPermission('exams.manage'), (req, res, next) => examController.recalculateResults(req, res, next));
router.get('/results/bulk-print', (req, res, next) => examController.bulkPrintResults(req, res, next));
router.get('/export-excel', checkPermission('exams.view'), (req, res, next) => excelController.exportExamTabulation(req, res, next));
router.get('/:examId/export-excel', checkPermission('exams.view'), (req, res, next) => excelController.exportExamTabulation(req, res, next));
router.get('/tabulation/cumulative', (req, res, next) => examController.cumulativeTabulation(req, res, next));
router.get('/tabulation', (req, res, next) => examController.tabulation(req, res, next));
router.get('/marksheet/:studentId', (req, res, next) => examController.marksheet(req, res, next));
router.get('/merit-list', (req, res, next) => examController.meritList(req, res, next));
router.get('/results/subjects', (req, res, next) => examController.resultsSubjectsPage(req, res, next));
router.get('/results/transcript', (req, res, next) => examController.resultsTranscriptPage(req, res, next));

module.exports = router;
