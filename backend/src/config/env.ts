import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error(
    'FATAL: JWT_SECRET environment variable (at least 32 characters) is required in production'
  );
}

if (isProd && !process.env.MONGODB_URI) {
  throw new Error('FATAL: MONGODB_URI environment variable is required in production');
}

const corsOrigins = Array.from(
  new Set(
    [process.env.FRONTEND_URL, process.env.CORS_ORIGIN]
      .filter(Boolean)
      .flatMap((val) => String(val).split(','))
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  )
);

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  mongodbUri:
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/thangadurai_shop_manager',
  jwtSecret:
    process.env.JWT_SECRET || 'dev-only-secret-change-before-production-32chars',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  corsOrigins: corsOrigins.length > 0 ? corsOrigins : ['http://localhost:5173'],
  seedOwnerName: process.env.SEED_OWNER_NAME || 'Thangadurai',
  seedOwnerUsername: process.env.SEED_OWNER_USERNAME || 'owner',
  seedOwnerPassword: process.env.SEED_OWNER_PASSWORD || 'Owner@123',
};
