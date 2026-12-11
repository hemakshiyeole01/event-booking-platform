import { NextFunction, Request, Response } from 'express';
import { AuthUser, verifyToken } from '../auth/auth.service';
import { AppError } from '../lib/errors';

// Lets TypeScript know that req.user exists after authenticate runs
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Requires "Authorization: Bearer <token>" and attaches the user to the request
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new AppError(401, 'Authentication required');
  }
  req.user = verifyToken(header.slice('Bearer '.length));
  next();
}

// Use after authenticate on admin-only routes
export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.role !== 'ADMIN') {
    throw new AppError(403, 'Admin access required');
  }
  next();
}