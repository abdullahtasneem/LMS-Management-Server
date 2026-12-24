import 'express';
import 'express-session';

declare global {
  namespace Express {
    interface User {
      id: string;
      role?: string;
      tenantId?: string | null;
      fullName?: string;
      email?: string;
      status?: string;
      tokenVersion?: number;
      customPermissions?: Record<string, any> | null;
      [key: string]: any;
    }

    interface Request {
      tenant?: any;
      tenantId?: string | null;
      tenantConfig?: any;
      features?: Record<string, boolean>;
      isSuperAdmin?: boolean;
      locale?: string;
      [key: string]: any;
    }
  }
}

declare module 'express-session' {
  interface SessionData {
    user?: any;
    locale?: string;
    flash?: { type: string; message: string };
    impersonatedFrom?: any;
    tenantSubdomain?: string;
    [key: string]: any;
  }
}

export {};
