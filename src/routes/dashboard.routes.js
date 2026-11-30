const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');

// Universal Dashboard Route
router.get('/', (req, res, next) => dashboardController.index(req, res, next));
router.get('/dashboard', (req, res, next) => dashboardController.index(req, res, next));

// Real-Time Analytics JSON Endpoint
router.get('/dashboard/analytics', (req, res, next) => dashboardController.getAnalyticsApi(req, res, next));
router.get('/api/v1/dashboard/analytics', (req, res, next) => dashboardController.getAnalyticsApi(req, res, next));

module.exports = router;
