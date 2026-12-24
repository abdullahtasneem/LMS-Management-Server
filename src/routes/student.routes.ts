const express = require('express');
const router = express.Router();
const _studentController_mod = require('../controllers/student.controller');

const studentController = _studentController_mod?.default || _studentController_mod;
const _excelController_mod = require('../controllers/excel.controller');

const excelController = _excelController_mod?.default || _excelController_mod;
const { uploadStudentPhoto } = require('../middlewares/upload.middleware');
const { checkStudentQuota } = require('../middlewares/studentQuota.middleware');
const { checkPermission } = require('../middlewares/permission.middleware');

// 1. Student admission & creation (enforcing student capacity quota limits)
router.get('/admission', (req, res, next) => studentController.admissionForm(req, res, next));
router.get('/create', (req, res, next) => studentController.admissionForm(req, res, next));
router.post('/admission', checkStudentQuota, uploadStudentPhoto, (req, res, next) => studentController.submitAdmission(req, res, next));
router.post('/create', checkStudentQuota, uploadStudentPhoto, (req, res, next) => studentController.submitAdmission(req, res, next));

// 2. Student edit & profile management
router.get('/:id/edit', (req, res, next) => studentController.editForm(req, res, next));
router.put('/:id', uploadStudentPhoto, (req, res, next) => studentController.updateStudent(req, res, next));
router.post('/:id/edit', uploadStudentPhoto, (req, res, next) => studentController.updateStudent(req, res, next));
router.post('/:id', uploadStudentPhoto, (req, res, next) => studentController.updateStudent(req, res, next));

// 3. Student Custom Fee Overrides & Recurring Discounts (Step 24)
router.get('/:id/fee-configs/json', (req, res, next) => studentController.getFeeConfigsJson(req, res, next));
router.post('/:id/fee-configs', (req, res, next) => studentController.saveFeeConfig(req, res, next));
router.put('/:id/fee-configs/:configId', (req, res, next) => studentController.saveFeeConfig(req, res, next));
router.delete('/:id/fee-configs/:configId', (req, res, next) => studentController.deleteFeeConfig(req, res, next));

// 3. Student printable credentials (ID Card, Admit Card, Marksheet, Testimonials)
router.get('/:id/id-card', (req, res, next) => studentController.idCard(req, res, next));
router.get('/:id/admit-card', (req, res, next) => studentController.admitCard(req, res, next));
router.get('/:id/marksheet', (req, res, next) => studentController.marksheet(req, res, next));
router.get('/:id/testimonial', (req, res, next) => studentController.testimonial(req, res, next));

// 0. Branded Excel / CSV Export
router.get('/export-excel', checkPermission('students.view'), (req, res, next) => excelController.exportStudents(req, res, next));

// 4. Student profile & list
router.get('/:id', (req, res, next) => studentController.profile(req, res, next));
router.get('/', (req, res, next) => studentController.index(req, res, next));

export default router;
