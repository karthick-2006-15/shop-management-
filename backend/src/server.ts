import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/db';
import { env } from './config/env';
import { ensureInitialOwnerSeeded } from './services/seedService';

async function startServer() {
  try {
    await connectDatabase();
    console.log('Connected to MongoDB');
    await ensureInitialOwnerSeeded(false);

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`Thangadurai Shop Manager API running on port ${env.port}`);
    });

    const shutdown = async () => {
      console.log('Shutting down server...');
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
