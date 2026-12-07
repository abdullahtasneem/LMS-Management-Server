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

// --- Examination Dashboard & Terms ---
router.get('/', (req, res, next) => examController.index(req, res, next));
router.post('/terms', (req, res, next) => examController.createExam(req, res, next));
router.put('/terms/:id', (req, res, next) => examController.updateExam(req, res, next));
router.delete('/terms/:id', (req, res, next) => examController.deleteExam(req, res, next));
router.post('/terms/:id/publish', (req, res, next) => examController.togglePublish(req, res, next));

// --- Routine Scheduler ---
router.get('/routine', (req, res, next) => examController.routine(req, res, next));
router.post('/routine', (req, res, next) => examController.saveRoutine(req, res, next));
router.delete('/routine/:id', (req, res, next) => examController.deleteRoutine(req, res, next));
router.get('/routine/print', (req, res, next) => examController.printRoutine(req, res, next));

// --- Admit Cards, Seat Plan & Hall Attendance ---
router.get('/admit-cards', (req, res, next) => examController.bulkAdmitCards(req, res, next));
router.get('/seat-plan', (req, res, next) => examController.seatPlan(req, res, next));
router.get('/hall-sheet', (req, res, next) => examController.hallAttendance(req, res, next));

// --- Marks Entry & Automated Grading Engine ---
router.get('/marks-entry', (req, res, next) => examController.marksEntry(req, res, next));
router.post('/marks-entry', (req, res, next) => examController.saveMarks(req, res, next));

// --- Tabulation Broadsheet, Marksheet & Merit Lists ---
router.get('/export-excel', checkPermission('exams.view'), (req, res, next) => excelController.exportExamTabulation(req, res, next));
router.get('/:examId/export-excel', checkPermission('exams.view'), (req, res, next) => excelController.exportExamTabulation(req, res, next));
router.get('/tabulation', (req, res, next) => examController.tabulation(req, res, next));
router.get('/marksheet/:studentId', (req, res, next) => examController.marksheet(req, res, next));
router.get('/merit-list', (req, res, next) => examController.meritList(req, res, next));

module.exports = router;
