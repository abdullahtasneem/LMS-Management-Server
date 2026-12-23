const express = require('express');
const router = express.Router();
const hifzController = require('../controllers/hifz.controller');
const { authorizeRoles } = require('../middlewares/rbac.middleware');

router.use(authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'TEACHER', 'STAFF'));

router.get('/', (req, res, next) => hifzController.index(req, res, next));
router.post('/', (req, res, next) => hifzController.save(req, res, next));
router.get('/history/:studentId', (req, res, next) => hifzController.studentHistory(req, res, next));

module.exports = router;
