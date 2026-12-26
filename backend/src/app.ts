import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { env, getIntegrationStatus } from './config/env';
import { stripMongoOperators } from './utils/sanitize';
import { generalLimiter } from './middleware/rateLimit';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import contactRoutes from './routes/contactRoutes';
import groupRoutes from './routes/groupRoutes';
import locationRoutes from './routes/locationRoutes';
import sosRoutes from './routes/sosRoutes';
import {
  journeyRoutes,
  reportRoutes,
  notificationRoutes,
  evidenceRoutes,
  qrRoutes,
  aiRoutes,
  placesRoutes,
  adminRoutes,
} from './routes/featureRoutes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.clientUrl.split(',').map((s) => s.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || !env.isProd) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
    })
  );

  app.use(compression());
  if (env.nodeEnv !== 'test') {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Sanitize incoming data against NoSQL operator injection ($gt, $ne, etc.)
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      req.body = stripMongoOperators(req.body);
    }
    if (req.query && typeof req.query === 'object') {
      req.query = stripMongoOperators(req.query);
    }
    if (req.params && typeof req.params === 'object') {
      req.params = stripMongoOperators(req.params);
    }
    next();
  });

  app.use('/api', generalLimiter);

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      service: 'SafeHer Backend API',
      status: 'running',
      health: '/api/health',
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'SafeHer Backend API',
      status: 'healthy',
      timestamp: new Date().toISOString(),
      integrations: getIntegrationStatus(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/contacts', contactRoutes);
  app.use('/api/groups', groupRoutes);
  app.use('/api/locations', locationRoutes);
  app.use('/api/sos', sosRoutes);
  app.use('/api/journeys', journeyRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/evidence', evidenceRoutes);
  app.use('/api/qr', qrRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/places', placesRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
