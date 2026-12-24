import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface JwtUserPayload {
  id: string;
  tenantId?: string;
  role: string;
  tokenVersion?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: JwtUserPayload;
}

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key-prod';

export function signStatelessToken(payload: JwtUserPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyStatelessToken(token: string): JwtUserPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JwtUserPayload;
  } catch {
    return null;
  }
}

export function requireJwtAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const cookieToken = (req as Request & { cookies?: Record<string, string> }).cookies?.rizex_token;
  const token = bearerToken || cookieToken;

  if (!token) {
    res.status(401).json({ success: false, message: 'Authentication token required.' });
    return;
  }

  const decoded = verifyStatelessToken(token);
  if (!decoded) {
    res.status(401).json({ success: false, message: 'Invalid or expired token.' });
    return;
  }

  req.user = decoded;
  next();
}
