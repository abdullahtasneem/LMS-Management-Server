/**
 * Permission Routes
 * Guarded by Super Admin / Institute Admin authorization
 */

const express = require('express');
const router = express.Router();
const _permissionController_mod = require('../controllers/permission.controller');

const permissionController = _permissionController_mod?.default || _permissionController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');
const { checkPermission } = require('../middlewares/permission.middleware');

// Institute Admin and Super Admin can manage permissions
router.use(authorizeRoles('SUPER_ADMIN', 'INSTITUTE_ADMIN'));
router.use(checkPermission('settings.manage'));

// Matrix View Console
router.get('/', (req, res, next) => permissionController.index(req, res, next));

// Batch Update Permissions
router.post('/', (req, res, next) => permissionController.update(req, res, next));

// Reset to Defaults
router.post('/reset', (req, res, next) => permissionController.reset(req, res, next));

export default router;
