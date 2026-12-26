import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { AppError } from '../utils/errors';
import { env } from '../config/env';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code || 'ERROR',
      details: err.details,
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({
      success: false,
      message:
        err.code === 'LIMIT_FILE_SIZE'
          ? `File exceeds maximum allowed size (${env.maxFileSizeMb} MB).`
          : err.message,
      code: 'UPLOAD_ERROR',
    });
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({
      success: false,
      message: `Invalid identifier for field "${err.path}".`,
      code: 'INVALID_ID',
    });
    return;
  }

  if ((err as { code?: number }).code === 11000) {
    res.status(409).json({
      success: false,
      message: 'A record with that unique value already exists.',
      code: 'DUPLICATE_KEY',
    });
    return;
  }

  console.error('[ERROR]', err);
  res.status(500).json({
    success: false,
    message: env.isProd ? 'Internal server error.' : err.message || 'Internal server error.',
    code: 'INTERNAL_ERROR',
  });
}
