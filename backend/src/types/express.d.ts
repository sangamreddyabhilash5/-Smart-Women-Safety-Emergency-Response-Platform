import { Request } from 'express';

export interface AuthUser {
  id: string;
  email: string;
  role: 'user' | 'admin';
  fullName: string;
  isVerified: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export interface AuthenticatedRequest extends Request {
  user: AuthUser;
}
