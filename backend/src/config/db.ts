import mongoose from 'mongoose';
import { env } from './env';

export async function connectDatabase(uri?: string): Promise<void> {
  // Enable Mongoose filter sanitization to prevent MongoDB operator injection
  mongoose.set('sanitizeFilter', true);
  mongoose.set('strictQuery', true);

  const targetUri = uri || env.mongodbUri;
  await mongoose.connect(targetUri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 10000,
  });
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
