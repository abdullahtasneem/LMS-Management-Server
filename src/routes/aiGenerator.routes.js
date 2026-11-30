/**
 * AI Question & Lesson Plan Generator Routes
 */

const express = require('express');
const router = express.Router();
const aiGeneratorController = require('../controllers/aiGenerator.controller');

router.get('/', aiGeneratorController.index);
router.get('/generate', (req, res) => res.redirect('/ai-generator'));
router.post('/generate', aiGeneratorController.generate);
router.get('/:id/print', aiGeneratorController.print);
router.get('/:id/delete', (req, res) => res.redirect('/ai-generator'));
router.post('/:id/delete', aiGeneratorController.delete);
router.get('/:id', aiGeneratorController.show);

module.exports = router;
