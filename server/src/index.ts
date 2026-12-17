import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { notificationStreamManager } from './services/notificationStreamManager.js';

const app = createApp();

async function startServer(): Promise<void> {
  await connectDatabase();

  const server = app.listen(env.PORT, () => {
    console.log(
      `CIVIIC API server running in ${env.NODE_ENV} mode at http://localhost:${env.PORT}`,
    );
  });

  let isShuttingDown = false;

  const shutdown = async (signal: string): Promise<void> => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;

    console.log(`Received ${signal}. Shutting down gracefully...`);
    notificationStreamManager.closeAll();

    const forceExitTimer = setTimeout(() => {
      console.error('Graceful shutdown timed out. Forcing exit.');
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    server.close(async () => {
      try {
        await disconnectDatabase();
        clearTimeout(forceExitTimer);
        process.exit(0);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Database disconnect error';
        console.error('Error during database disconnect:', message);
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });

  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  process.on('unhandledRejection', (reason: unknown) => {
    const message =
      reason instanceof Error ? reason.message : 'Unhandled rejection';
    console.error('Unhandled promise rejection:', message);
  });
}

if (process.env.VERCEL !== '1') {
  startServer().catch((err: unknown) => {
    const message =
      err instanceof Error ? err.message : 'Unknown startup error';
    console.error('Failed to start CIVIIC API server:', message);
    process.exit(1);
  });
}

export default app;
