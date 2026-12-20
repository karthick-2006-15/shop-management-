import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { env } from './config/env';
import auditRoutes from './routes/auditRoutes';
import authRoutes from './routes/authRoutes';
import billRoutes from './routes/billRoutes';
import closingRoutes from './routes/closingRoutes';
import creditRoutes from './routes/creditRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import expenseRoutes from './routes/expenseRoutes';
import incomeRoutes from './routes/incomeRoutes';
import reportRoutes from './routes/reportRoutes';
import userRoutes from './routes/userRoutes';
import { AppError, errorHandler, notFoundHandler } from './utils/errors';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet());

  const allowedOrigins = env.corsOrigins;

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalized = origin.trim().replace(/\/+$/, '');
        if (allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new AppError('Origin not allowed by CORS.', 403, 'CORS_FORBIDDEN'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));

  if (env.nodeEnv !== 'test') {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
  });
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
      success: dbConnected,
      data: {
        status: dbConnected ? 'ok' : 'degraded',
        database: dbConnected ? 'connected' : 'disconnected',
        app: 'Thangadurai Shop Manager',
        timezone: 'Asia/Kolkata',
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/income', incomeRoutes);
  app.use('/api/expenses', expenseRoutes);
  app.use('/api/credit', creditRoutes);
  app.use('/api/bills', billRoutes);
  app.use('/api/closing', closingRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/audit', auditRoutes);

  app.use('/api', notFoundHandler);

  // When deployed as a single full-stack Node.js app on FlareLax, serve frontend/dist
  const frontendDistDir = path.resolve(__dirname, '../../frontend/dist');
  const frontendIndexPath = path.join(frontendDistDir, 'index.html');
  const shouldServeFrontend =
    process.env.SERVE_FRONTEND !== 'false' &&
    (env.isProd || process.env.SERVE_FRONTEND === 'true') &&
    fs.existsSync(frontendIndexPath);

  if (shouldServeFrontend) {
    app.use(
      express.static(frontendDistDir, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'manifest.webmanifest' ||
            base === 'registerSW.js'
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );

    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(frontendIndexPath);
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
