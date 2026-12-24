const express = require('express');
const router = express.Router();
const _paymentController_mod = require('../controllers/payment.controller');

const paymentController = _paymentController_mod?.default || _paymentController_mod;

// Public / Parent Online Checkout & Sandbox Simulator
router.get('/checkout/:invoiceId', (req, res, next) => paymentController.checkout(req, res, next));
router.get('/simulate', (req, res, next) => paymentController.simulate(req, res, next));

export default router;
