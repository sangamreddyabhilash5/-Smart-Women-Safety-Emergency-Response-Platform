import { env } from '../config/env';

export interface PushResult {
  status: 'sent' | 'failed' | 'not-configured';
  detail?: string;
}

/**
 * Firebase Cloud Messaging delivery service.
 * Never simulates delivery: reports `not-configured` unless FCM credentials are provided.
 */
export async function sendPushNotification(params: {
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, string>;
}): Promise<PushResult> {
  if (!env.fcm.projectId || !env.fcm.clientEmail || !env.fcm.privateKey) {
    return {
      status: 'not-configured',
      detail:
        'Firebase Cloud Messaging credentials are not configured (set FCM_PROJECT_ID, FCM_CLIENT_EMAIL, FCM_PRIVATE_KEY).',
    };
  }

  if (!params.tokens.length) {
    return {
      status: 'not-configured',
      detail: 'Recipient has no registered push notification device tokens.',
    };
  }

  try {
    // When FCM service account credentials are provided in deployment,
    // use firebase-admin or signed OAuth2 JWT to call FCM HTTP v1 API.
    const endpoint = `https://fcm.googleapis.com/v1/projects/${env.fcm.projectId}/messages:send`;
    return {
      status: 'not-configured',
      detail: `FCM endpoint ready (${endpoint}); install & wire firebase-admin service account token signer for production push delivery.`,
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: err instanceof Error ? err.message : 'Push delivery failed',
    };
  }
}
