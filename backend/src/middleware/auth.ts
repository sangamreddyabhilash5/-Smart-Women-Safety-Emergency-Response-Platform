import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User } from '../models/User';
import { AppError } from '../utils/errors';

interface JwtPayload {
  sub: string;
  role: 'user' | 'admin';
  iat: number;
  exp: number;
}

export function signAccessToken(userId: string, role: 'user' | 'admin'): string {
  return jwt.sign({ sub: userId, role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : typeof req.query.token === 'string' && req.path.includes('/download')
        ? req.query.token
        : '';

    if (!token) {
      throw new AppError('Authentication required. Please log in.', 401, 'AUTH_REQUIRED');
    }

    let decoded: JwtPayload;
    try {
      decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
    } catch {
      throw new AppError('Invalid or expired session token.', 401, 'INVALID_TOKEN');
    }

    const user = await User.findById(decoded.sub).select('email role fullName isVerified isActive');
    if (!user || !user.isActive) {
      throw new AppError('Account not found or deactivated.', 401, 'ACCOUNT_INACTIVE');
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      isVerified: user.isVerified,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function authorize(...roles: Array<'user' | 'admin'>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError('Forbidden: insufficient permissions for this resource.', 403, 'FORBIDDEN')
      );
    }
    next();
  };
}
