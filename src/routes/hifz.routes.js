const express = require('express');
const router = express.Router();
const hifzController = require('../controllers/hifz.controller');

router.get('/', (req, res, next) => hifzController.index(req, res, next));
router.post('/', (req, res, next) => hifzController.save(req, res, next));
router.get('/history/:studentId', (req, res, next) => hifzController.studentHistory(req, res, next));

module.exports = router;
