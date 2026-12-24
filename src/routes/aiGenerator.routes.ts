/**
 * AI Question & Lesson Plan Generator Routes
 */

const express = require('express');
const router = express.Router();
const _aiGeneratorController_mod = require('../controllers/aiGenerator.controller');

const aiGeneratorController = _aiGeneratorController_mod?.default || _aiGeneratorController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');

router.use(authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'TEACHER'));

router.get('/', aiGeneratorController.index);
router.get('/generate', (req, res) => res.redirect('/ai-generator'));
router.post('/generate', aiGeneratorController.generate);
router.get('/:id/print', aiGeneratorController.print);
router.get('/:id/delete', (req, res) => res.redirect('/ai-generator'));
router.post('/:id/delete', aiGeneratorController.delete);
router.get('/:id', aiGeneratorController.show);

export default router;
