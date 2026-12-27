import type { IncomingMessage, ServerResponse } from 'http';
import { createApp } from '../src/app';
import { connectDatabase } from '../src/config/database';
import { validateProdEnv } from '../src/config/env';
import { ensureSeedAdmin } from '../src/utils/seed';

let appPromise: Promise<ReturnType<typeof createApp>> | null = null;

async function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      validateProdEnv();
      await connectDatabase();
      await ensureSeedAdmin();
      return createApp();
    })();
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await getApp();
  return app(req, res);
}
