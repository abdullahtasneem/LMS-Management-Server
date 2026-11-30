/**
 * Mini LMS Routes
 */

const express = require('express');
const router = express.Router();
const lmsController = require('../controllers/lms.controller');

router.get('/', lmsController.index);
router.get('/create', lmsController.create);
router.post('/', lmsController.store);
router.get('/:id/submit', (req, res) => res.redirect('/lms/' + req.params.id));
router.post('/:id/submit', lmsController.submitAssignment);
router.get('/:id/submissions/:submissionId/grade', (req, res) => res.redirect('/lms/' + req.params.id));
router.post('/:id/submissions/:submissionId/grade', lmsController.gradeSubmission);
router.get('/:id', lmsController.show);

module.exports = router;
