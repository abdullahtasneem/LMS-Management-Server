const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const _admissionController_mod = require('../controllers/admission.controller');

const admissionController = _admissionController_mod?.default || _admissionController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');
const { checkPermission } = require('../middlewares/permission.middleware');

const uploadDir = path.join(__dirname, '../../public/uploads/admissions');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPG, PNG, WEBP, and PDF files are allowed'));
  },
});

const docFields = upload.fields([
  { name: 'studentPhoto', maxCount: 1 },
  { name: 'birthCertDoc', maxCount: 1 },
  { name: 'marksheetDoc', maxCount: 1 },
  { name: 'guardianNidDoc', maxCount: 1 },
]);

// Public Guardian Self-Admission & Tracker
router.get('/apply', (req, res, next) => admissionController.publicApplyPage(req, res, next));
router.post('/apply', docFields, (req, res, next) => admissionController.submitApplication(req, res, next));
router.get('/slip/:trackingId', (req, res, next) => admissionController.applicationSlip(req, res, next));
router.get('/track', (req, res, next) => admissionController.trackPage(req, res, next));
router.post('/track', (req, res, next) => admissionController.trackPage(req, res, next));

// Admin Verification Desk & Campaign Control
const adminGuard = authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF');
router.get('/', adminGuard, checkPermission('students.view', 'students.create'), (req, res, next) => admissionController.adminDesk(req, res, next));
router.post('/campaign', adminGuard, checkPermission('students.create', 'settings.manage'), (req, res) => admissionController.saveCampaign(req, res));
router.post('/:id/status', adminGuard, checkPermission('students.edit', 'students.create'), (req, res) => admissionController.changeStatus(req, res));
router.post('/:id/convert', adminGuard, checkPermission('students.create'), (req, res) => admissionController.convertToStudent(req, res));

export default router;
