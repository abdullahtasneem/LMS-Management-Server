/**
 * Digital OTP Gate Pass Routes
 */

const express = require('express');
const router = express.Router();
const gatePassController = require('../controllers/gatepass.controller');

router.get('/', gatePassController.index);
router.get('/student-lookup', gatePassController.lookupStudent);
router.get('/request-otp', (req, res) => res.redirect('/gatepass'));
router.post('/request-otp', gatePassController.requestOtp);
router.get('/verify-otp', (req, res) => res.redirect('/gatepass'));
router.post('/verify-otp', gatePassController.verifyOtp);
router.get('/:id/slip', gatePassController.slip);

module.exports = router;
