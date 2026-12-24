import express, { Request, Response, NextFunction } from 'express';
import institutePolicyService from '../services/institutePolicy.service';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const _controlCenterController_mod = require('../controllers/controlCenter.controller');
const controlCenterController = _controlCenterController_mod?.default || _controlCenterController_mod;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { checkPermission } = require('../middlewares/permission.middleware');

const router = express.Router();

interface TenantReq extends Request {
  tenant?: {
    id?: string;
    instituteType?: 'SCHOOL' | 'KINDERGARTEN_HIGH_SCHOOL' | 'COLLEGE' | 'ALIA_MADRASA' | 'QAWMI_MADRASA' | 'UNIVERSITY';
  };
  user?: {
    role?: string;
  };
}

router.get('/', checkPermission('settings.view'), (req: Request, res: Response, next: NextFunction) =>
  controlCenterController.index(req, res, next)
);
router.post('/general', checkPermission('settings.manage'), (req: Request, res: Response, next: NextFunction) =>
  controlCenterController.saveGeneral(req, res, next)
);
router.post('/modules', checkPermission('settings.manage'), (req: Request, res: Response, next: NextFunction) =>
  controlCenterController.saveModules(req, res, next)
);
router.post('/exam', checkPermission('settings.manage'), (req: Request, res: Response, next: NextFunction) =>
  controlCenterController.saveExamConfig(req, res, next)
);
router.post('/documents', checkPermission('settings.manage'), (req: Request, res: Response, next: NextFunction) =>
  controlCenterController.saveDocumentsConfig(req, res, next)
);

router.get('/policies', (req: TenantReq, res: Response) => {
  const policy = institutePolicyService.getPolicy(req.tenant || {});
  const allowedMenus = institutePolicyService.getAllowedMenus(req.tenant?.instituteType);
  res.json({ success: true, policy, allowedMenus });
});

router.post('/policies', (req: TenantReq, res: Response) => {
  const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';
  const policy = institutePolicyService.updatePolicy(req.tenant || {}, req.body || {}, isSuperAdmin);
  res.json({ success: true, policy });
});

export default router;
