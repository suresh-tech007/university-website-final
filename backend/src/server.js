import { createApp } from './app.js';
import config from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { storageInfo } from './services/storageService.js';

async function start() {
  try {
    await connectDB();
    // eslint-disable-next-line no-console
    console.log(`[db] connected to MongoDB (${config.env})`);
    const storage = storageInfo();
    if (config.isProduction && storage.driver !== 'cloudinary') {
      // eslint-disable-next-line no-console
      console.warn('[storage] WARNING: Cloudinary is not active. Uploads will be stored on the local disk, which is ephemeral on Render and will be lost on redeploy/restart. Set STORAGE_DRIVER=cloudinary and the CLOUDINARY_* variables.');
    }
    const app = createApp();
    const server = app.listen(config.port, () => {
      // eslint-disable-next-line no-console
      console.log(`[api] WBBVET University API listening on port ${config.port} (${config.env}, storage: ${storage.driver})`);
    });
    const shutdown = async (signal) => {
      // eslint-disable-next-line no-console
      console.log(`\n[api] ${signal} received, shutting down...`);
      // Render waits a short grace period before SIGKILL; make sure we exit cleanly.
      const forceExit = setTimeout(() => process.exit(0), 10000);
      forceExit.unref();
      server.close(async () => {
        try { await disconnectDB(); } catch { /* ignore */ }
        process.exit(0);
      });
    };
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('[api] failed to start:', error.message);
    process.exit(1);
  }
}

start();
