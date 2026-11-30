const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/payment.controller');

// Public / Parent Online Checkout & Sandbox Simulator
router.get('/checkout/:invoiceId', (req, res, next) => paymentController.checkout(req, res, next));
router.get('/simulate', (req, res, next) => paymentController.simulate(req, res, next));

module.exports = router;
