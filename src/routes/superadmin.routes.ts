/**
 * Super Admin Routes
 * Guarded by authorizeRoles('SUPER_ADMIN')
 */

const express = require('express');
const router = express.Router();
const _superAdminController_mod = require('../controllers/superadmin.controller');

const superAdminController = _superAdminController_mod?.default || _superAdminController_mod;
const _excelController_mod = require('../controllers/excel.controller');

const excelController = _excelController_mod?.default || _excelController_mod;
const { authorizeRoles } = require('../middlewares/rbac.middleware');

// Apply strict Super Admin authorization guard to all subroutes
router.use(authorizeRoles('SUPER_ADMIN'));

// 1. Dashboard Console
router.get('/', (req, res, next) => superAdminController.index(req, res, next));
router.get('/dashboard', (req, res, next) => superAdminController.index(req, res, next));

// 2. Tenant Provisioning & Search (Step 20 & 26)
router.get('/tenants/export-excel', (req, res, next) => excelController.exportSuperAdminTenants(req, res, next));
router.get('/tenants', (req, res, next) => superAdminController.getTenantsPaginated(req, res, next));
router.post('/tenants/provision', (req, res, next) => superAdminController.provisionTenant(req, res, next));
router.post('/tenants/create', (req, res, next) => superAdminController.provisionTenant(req, res, next));

// 2.1 Tenant Rental Terms & Expiry (Step 20)
router.post('/tenants/:id/rental', (req, res, next) => superAdminController.updateTenantRental(req, res, next));

// 2.2 Tenant Status Toggle
router.post('/tenants/:id/status', (req, res, next) => superAdminController.updateTenantStatus(req, res, next));
router.get('/tenants/:id/status', (req, res, next) => superAdminController.updateTenantStatus(req, res, next));

// 2.3 Super Admin Password Reset Tool (Step 26)
router.post('/tenants/:tenantId/reset-password', (req, res, next) => superAdminController.resetAdminPassword(req, res, next));
router.post('/tenants/:tenantId/password', (req, res, next) => superAdminController.resetAdminPassword(req, res, next));

// 3. SaaS Plan Management
router.post('/tenants/:id/plan', (req, res, next) => superAdminController.updateTenantPlan(req, res, next));

// 3.1 Tenant Feature & Module Package Control (Step 19 Level 1)
router.post('/tenants/:id/features', (req, res, next) => superAdminController.updateTenantFeatures(req, res, next));
router.get('/tenants/:id/features', (req, res, next) => superAdminController.updateTenantFeatures(req, res, next));

// 4. Platform Revenue Analytics
router.get('/revenue', (req, res, next) => superAdminController.getRevenueStats(req, res, next));
router.get('/revenue/json', (req, res, next) => superAdminController.getRevenueStatsJson(req, res, next));
router.get('/api/revenue', (req, res, next) => superAdminController.getRevenueStatsJson(req, res, next));

// 5. Impersonate Tenant Support Access
router.get('/impersonate/:tenantId', (req, res, next) => superAdminController.impersonateTenant(req, res, next));

export default router;
