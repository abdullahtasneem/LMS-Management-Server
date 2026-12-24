/**
 * Public Verification Routes
 * Completely unauthenticated routes accessible by any smartphone scanner
 */

const express = require('express');
const router = express.Router();
const _verificationController_mod = require('../controllers/verification.controller');

const verificationController = _verificationController_mod?.default || _verificationController_mod;

// 1. Student ID Card Verification
router.get('/student/:token', (req, res) => verificationController.verifyStudent(req, res));
router.get('/student', (req, res) => {
  return verificationController.renderInvalid(req, res, {
    type: 'student',
    identifier: 'NONE',
    title: 'টোকেন প্রদান করা হয়নি',
    message: 'শিক্ষার্থী পরিচয়পত্র যাচাইয়ের জন্য ভ্যালিড কিউআর কোড স্ক্যান করুন।',
  });
});

// 2. Examination Admit Card Verification
router.get('/admit/:exam_id/:token', (req, res) => verificationController.verifyAdmit(req, res));
router.get('/admit/:token', (req, res) => {
  req.params.exam_id = 'exam';
  return verificationController.verifyAdmit(req, res);
});

// 3. Money Receipt Verification
router.get('/receipt/:receipt_no', (req, res) => verificationController.verifyReceipt(req, res));

// 4. Testimonial / Character Certificate / TC Verification
router.get('/certificate/:cert_no', (req, res) => verificationController.verifyCertificate(req, res));
router.get('/testimonial/:cert_no', (req, res) => verificationController.verifyCertificate(req, res));
router.get('/tc/:cert_no', (req, res) => verificationController.verifyCertificate(req, res));

// 5. Staff ID Card Verification (Step 28)
router.get('/staff/:token', (req, res) => verificationController.verifyStaff(req, res));

// 6. Official Institutional Notice Verification (Step 34)
router.get('/notice/:verify_token', (req, res) => verificationController.verifyNotice(req, res));

// 7. Official Payment Voucher Verification (Step 35)
router.get('/voucher/:verify_token', (req, res) => verificationController.verifyVoucher(req, res));

export default router;
