/**
 * Staff & Sub-Admin User Routes
 * Guarded by Super Admin, Institute Admin, and Co-Admin authorization
 */

const express = require('express');
const router = express.Router();
const _staffUserController_mod = require('../controllers/staffUser.controller');

const staffUserController = _staffUserController_mod?.default || _staffUserController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');
const { checkPermission } = require('../middlewares/permission.middleware');

// Protect entire route hierarchy: only Institute Admin, Co-Admin, or Super Admin can access
router.use(authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN'));

// Staff Directory & Management UI
router.get('/', (req, res, next) => staffUserController.index(req, res, next));

// JSON API endpoint for staff listing
router.get('/json', (req, res, next) => staffUserController.listJson(req, res, next));

// Create Staff User
router.post('/', (req, res, next) => staffUserController.create(req, res, next));

// Update Staff User (Supports both PUT and POST /:id/update for web forms)
router.put('/:id', (req, res, next) => staffUserController.update(req, res, next));
router.post('/:id/update', (req, res, next) => staffUserController.update(req, res, next));

// Toggle Active / Inactive Status
router.post('/:id/toggle-status', (req, res, next) => staffUserController.toggleStatus(req, res, next));

// Delete Staff User
router.delete('/:id', (req, res, next) => staffUserController.delete(req, res, next));
router.post('/:id/delete', (req, res, next) => staffUserController.delete(req, res, next));

export default router;
