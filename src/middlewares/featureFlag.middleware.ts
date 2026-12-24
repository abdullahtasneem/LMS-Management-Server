/**
 * Dynamic Feature Flag Guard Middleware
 * Ensures routes are only accessible if the tenant has the module enabled.
 */

import { Request, Response, NextFunction } from 'express';

export function requireFeature(featureKey: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.isSuperAdmin) {
      return next();
    }

    const features = req.features || {};
    const isEnabled = Boolean(features[featureKey]);

    if (!isEnabled) {
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(403).json({
          success: false,
          message: `Module '${featureKey}' is not enabled for this institution plan.`,
        });
      }

      return res.status(403).render('errors/403', {
        title: 'Module Disabled',
        message: `The requested module (${featureKey}) is not active for your institution's subscription plan or institute type. Contact your administrator to activate this module.`,
      });
    }

    return next();
  };
}
