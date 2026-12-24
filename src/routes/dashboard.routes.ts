const express = require('express');
const router = express.Router();
const __dashCtrl_mod = require('../controllers/dashboard.controller');

const _dashCtrl = __dashCtrl_mod?.default || __dashCtrl_mod;
const dashboardController = _dashCtrl.default || _dashCtrl;

// Universal Dashboard Route
router.get('/', (req, res, next) => dashboardController.index(req, res, next));
router.get('/dashboard', (req, res, next) => dashboardController.index(req, res, next));

// Real-Time Analytics JSON Endpoint
router.get('/dashboard/analytics', (req, res, next) => dashboardController.getAnalyticsApi(req, res, next));
router.get('/api/v1/dashboard/analytics', (req, res, next) => dashboardController.getAnalyticsApi(req, res, next));

export default router;
