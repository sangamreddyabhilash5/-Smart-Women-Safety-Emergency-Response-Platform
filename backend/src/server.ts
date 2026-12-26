import http from 'http';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env, validateProdEnv, getIntegrationStatus } from './config/env';
import { initSocket } from './socket/socketManager';
import { startJourneyMonitor, stopJourneyMonitor } from './services/journeyMonitor';
import { ensureSeedAdmin } from './utils/seed';

async function bootstrap() {
  validateProdEnv();
  const dbInfo = await connectDatabase();

  if (dbInfo.mode === 'memory') {
    // Ensure a local admin account exists for immediate testing in in-memory dev mode
    await ensureSeedAdmin();
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocket(httpServer);
  startJourneyMonitor();

  httpServer.listen(env.port, () => {
    const integrations = getIntegrationStatus();
    console.log(`[SafeHer API] Listening on http://localhost:${env.port}`);
    console.log(`[SafeHer API] Database mode: ${dbInfo.mode}`);
    console.log(
      `[SafeHer API] Integrations -> SMTP: ${integrations.smtpConfigured ? 'YES' : 'NO'}, FCM: ${
        integrations.fcmConfigured ? 'YES' : 'NO'
      }, AI: ${integrations.aiProvider}`
    );
  });

  const shutdown = async () => {
    console.log('[SafeHer API] Shutting down gracefully...');
    stopJourneyMonitor();
    httpServer.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[SafeHer API] Fatal startup error:', err);
  process.exit(1);
});
