/**
 * Academic Routes
 * CRUD endpoints for Classes/Marhalas, Sections, and Subjects
 * Supports live student counts, safe deletion guards, and teacher assignment.
 */

const express = require('express');
const router = express.Router();
const academicController = require('../controllers/academic.controller');

// --- Classes & Marhalas ---
router.get('/classes', (req, res, next) => academicController.listClasses(req, res, next));
router.post('/classes', (req, res, next) => academicController.createClass(req, res, next));
router.put('/classes/:id', (req, res, next) => academicController.updateClass(req, res, next));
router.delete('/classes/:id', (req, res, next) => academicController.deleteClass(req, res, next));
router.post('/classes/:id/archive', (req, res, next) => academicController.archiveClass(req, res, next));
router.get('/api/classes', (req, res, next) => academicController.listClassesApi(req, res, next));

// --- Sections ---
router.get('/api/sections', (req, res, next) => academicController.listSectionsApi(req, res, next));
router.post('/sections', (req, res, next) => academicController.createSection(req, res, next));
router.put('/sections/:id', (req, res, next) => academicController.updateSection(req, res, next));
router.delete('/sections/:id', (req, res, next) => academicController.deleteSection(req, res, next));

// --- Subjects & Teacher Assignment ---
router.get('/subjects', (req, res, next) => academicController.listSubjects(req, res, next));
router.post('/subjects', (req, res, next) => academicController.createSubject(req, res, next));
router.put('/subjects/:id', (req, res, next) => academicController.updateSubject(req, res, next));
router.delete('/subjects/:id', (req, res, next) => academicController.deleteSubject(req, res, next));
router.get('/api/subjects', (req, res, next) => academicController.listSubjectsApi(req, res, next));

module.exports = router;
