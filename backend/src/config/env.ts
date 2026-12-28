import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || '',
  useMemoryDb: process.env.USE_MEMORY_DB === 'true',

  jwtSecret:
    process.env.JWT_SECRET ||
    (isProd ? '' : 'safeher-dev-only-jwt-secret-change-in-production-64-chars-min'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  jwtResetSecret:
    process.env.JWT_RESET_SECRET ||
    (isProd ? '' : 'safeher-dev-only-reset-secret-change-in-production-64-chars'),

  uploadDir: process.env.VERCEL
    ? '/tmp/safeher-uploads'
    : path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads'),
  maxFileSizeMb: parseInt(process.env.MAX_FILE_SIZE_MB || '10', 10),

  smtp: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: parseInt((process.env.SMTP_PORT || '587').trim(), 10),
    secure: (process.env.SMTP_SECURE || '').trim() === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').replace(/\s+/g, ''),
    from: (process.env.SMTP_FROM || 'SafeHer Safety Alerts <alerts@safeher.local>')
      .trim()
      .replace(/^["']|["']$/g, ''),
  },

  fcm: {
    projectId: process.env.FCM_PROJECT_ID || '',
    clientEmail: process.env.FCM_CLIENT_EMAIL || '',
    privateKey: (process.env.FCM_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
  },

  ai: {
    provider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
  },

  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    fromNumber: process.env.TWILIO_FROM_NUMBER || '',
    whatsappFrom: process.env.TWILIO_WHATSAPP_FROM || '',
    autoCallOnSos: process.env.TWILIO_AUTO_CALL_ON_SOS !== 'false',
  },

  seedAdminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@safeher.local',
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD || 'ChangeMe!Admin2026',
};

export function validateProdEnv(): void {
  if (env.isProd) {
    if (!env.jwtSecret || env.jwtSecret.length < 32) {
      throw new Error('JWT_SECRET must be set to a strong random string (>=32 chars) in production.');
    }
    if (!env.jwtResetSecret || env.jwtResetSecret.length < 32) {
      throw new Error('JWT_RESET_SECRET must be set in production.');
    }
    if (!env.mongodbUri && !env.useMemoryDb) {
      throw new Error('MONGODB_URI must be set in production.');
    }
  }
}

export function getIntegrationStatus() {
  return {
    smtpConfigured: Boolean(env.smtp.host && env.smtp.user && env.smtp.pass),
    fcmConfigured: Boolean(env.fcm.projectId && env.fcm.clientEmail && env.fcm.privateKey),
    twilioConfigured: Boolean(env.twilio.accountSid && env.twilio.authToken && env.twilio.fromNumber),
    aiConfigured: Boolean(
      (env.ai.provider === 'gemini' && env.ai.geminiApiKey) ||
        (env.ai.provider === 'openai' && env.ai.openaiApiKey) ||
        env.ai.geminiApiKey ||
        env.ai.openaiApiKey
    ),
    aiProvider: env.ai.geminiApiKey ? 'gemini' : env.ai.openaiApiKey ? 'openai' : 'offline-knowledge-base',
    databaseMode: env.useMemoryDb || !env.mongodbUri ? 'memory-or-unset' : 'mongodb',
  };
}
