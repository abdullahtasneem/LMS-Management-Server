const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendance.controller');
const studentController = require('../controllers/student.controller');
const paymentController = require('../controllers/payment.controller');
const dashboardController = require('../controllers/dashboard.controller');
const prisma = require('../config/database');

// 0. System Health & Tenant Info API (Decoupled Frontend Integration)
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'RizeX Multi-Tenant EMS Express Backend',
    version: '1.0.0',
    port: process.env.PORT || 5000,
    timestamp: new Date().toISOString(),
    tenant: req.tenant ? {
      id: req.tenant.id,
      name: req.tenant.name,
      subdomain: req.tenant.subdomain,
      type: req.tenant.type
    } : null
  });
});

// List Active Tenants for Frontend Quick Switcher
router.get('/tenants', async (req, res) => {
  try {
    const tenants = await prisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        subdomain: true,
        type: true,
        status: true,
        logo: true,
        primaryColor: true
      },
      take: 20
    });
    res.json({ success: true, tenants });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 1. REST API Webhook for Biometric / RFID Device Punch Logs
router.post('/attendance/device-punch', (req, res, next) => attendanceController.devicePunchWebhook(req, res, next));
router.get('/attendance/overview', (req, res, next) => attendanceController.overview(req, res, next));

// 2. Real-Time Dashboard Analytics JSON API
router.get('/dashboard/analytics', (req, res, next) => dashboardController.getAnalyticsApi(req, res, next));

// 3. Student directory JSON API
router.get('/students', (req, res, next) => studentController.index(req, res, next));

// 4. Online Payment Gateway Webhooks & Initiate Endpoints
router.get('/payment/:gateway/initiate', (req, res) => res.redirect('/accounts/invoices'));
router.post('/payment/:gateway/initiate', (req, res, next) => paymentController.initiate(req, res, next));
router.all('/payment/:gateway/callback', (req, res, next) => paymentController.callback(req, res, next));

module.exports = router;
