import type { Request, Response, NextFunction } from 'express';

export interface TenantRequest extends Request {
  tenant?: {
    id: string;
    subdomain?: string;
    instituteType?: string;
    [key: string]: unknown;
  };
}

/**
 * Enforces strict multi-tenant isolation.
 * Rejects requests that lack a resolved tenantId so one institute
 * can never query or mutate another institute's data.
 */
export function requireTenantContext(
  req: TenantRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.tenant || !req.tenant.id) {
    res.status(403).json({
      success: false,
      message: 'Tenant context is required for this operation.',
    });
    return;
  }
  next();
}
