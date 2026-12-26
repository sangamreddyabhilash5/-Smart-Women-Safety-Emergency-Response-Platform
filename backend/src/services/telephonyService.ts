import { env } from '../config/env';

export interface TelephonyResult {
  status: 'sent' | 'failed' | 'not-configured';
  detail?: string;
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizePhone(raw: string): string {
  const cleaned = raw.replace(/[^+\d]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
  // Default to +91 if a 10-digit Indian mobile number is entered without country code
  if (cleaned.length === 10) return `+91${cleaned}`;
  return `+${cleaned}`;
}

function getAuthHeader(): string {
  return `Basic ${Buffer.from(`${env.twilio.accountSid}:${env.twilio.authToken}`).toString('base64')}`;
}

/**
 * Places a real automated emergency voice call via Twilio REST API.
 * Never simulates a call: returns `not-configured` unless Twilio credentials are set.
 */
export async function placeEmergencyVoiceCall(params: {
  toPhone: string;
  ownerName: string;
  message: string;
  locationLink?: string;
}): Promise<TelephonyResult> {
  if (!env.twilio.accountSid || !env.twilio.authToken || !env.twilio.fromNumber) {
    return {
      status: 'not-configured',
      detail:
        'Twilio Voice is not configured on the server (set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER in backend/.env).',
    };
  }

  const to = normalizePhone(params.toPhone);
  if (!to) {
    return { status: 'failed', detail: 'Invalid recipient phone number.' };
  }

  const spokenText = escapeXml(
    `Urgent SafeHer emergency alert from ${params.ownerName}. ${params.message}. Please check your SMS or email for the GPS location link immediately. Repeating: Emergency alert from ${params.ownerName}.`
  );
  const twiml = `<Response><Say voice="alice" loop="2">${spokenText}</Say></Response>`;

  try {
    const body = new URLSearchParams({
      To: to,
      From: env.twilio.fromNumber,
      Twiml: twiml,
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.twilio.accountSid)}/Calls.json`,
      {
        method: 'POST',
        headers: {
          Authorization: getAuthHeader(),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );

    const data = (await res.json()) as { sid?: string; status?: string; message?: string };
    if (!res.ok) {
      return {
        status: 'failed',
        detail: data.message || `Twilio Call API error (HTTP ${res.status})`,
      };
    }

    return {
      status: 'sent',
      detail: `Twilio call initiated to ${to} (status: ${data.status || 'queued'}, sid: ${data.sid || 'n/a'})`,
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: err instanceof Error ? err.message : 'Twilio Voice network error',
    };
  }
}

/**
 * Sends a real SMS via Twilio REST API.
 * Never simulates delivery: returns `not-configured` unless Twilio credentials are set.
 */
export async function sendEmergencySms(params: {
  toPhone: string;
  body: string;
}): Promise<TelephonyResult> {
  if (!env.twilio.accountSid || !env.twilio.authToken || !env.twilio.fromNumber) {
    return {
      status: 'not-configured',
      detail:
        'Twilio SMS is not configured on the server (set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER in backend/.env).',
    };
  }

  const to = normalizePhone(params.toPhone);
  if (!to) {
    return { status: 'failed', detail: 'Invalid recipient phone number.' };
  }

  try {
    const form = new URLSearchParams({
      To: to,
      From: env.twilio.fromNumber,
      Body: params.body,
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.twilio.accountSid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: getAuthHeader(),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      }
    );

    const data = (await res.json()) as { sid?: string; status?: string; message?: string };
    if (!res.ok) {
      return {
        status: 'failed',
        detail: data.message || `Twilio SMS API error (HTTP ${res.status})`,
      };
    }

    return {
      status: 'sent',
      detail: `Twilio SMS accepted for ${to} (status: ${data.status || 'queued'}, sid: ${data.sid || 'n/a'})`,
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: err instanceof Error ? err.message : 'Twilio SMS network error',
    };
  }
}

/**
 * Sends a real WhatsApp message in the background via Twilio WhatsApp API / Sandbox.
 */
export async function sendEmergencyWhatsApp(params: {
  toPhone: string;
  body: string;
}): Promise<TelephonyResult> {
  if (!env.twilio.accountSid || !env.twilio.authToken || !env.twilio.whatsappFrom) {
    return {
      status: 'not-configured',
      detail:
        'Twilio WhatsApp is not configured (set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM in backend/.env).',
    };
  }

  const to = normalizePhone(params.toPhone);
  if (!to) {
    return { status: 'failed', detail: 'Invalid recipient phone number.' };
  }

  const fromWa = env.twilio.whatsappFrom.startsWith('whatsapp:')
    ? env.twilio.whatsappFrom
    : `whatsapp:${env.twilio.whatsappFrom}`;

  try {
    const form = new URLSearchParams({
      To: `whatsapp:${to}`,
      From: fromWa,
      Body: params.body,
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.twilio.accountSid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: getAuthHeader(),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      }
    );

    const data = (await res.json()) as { sid?: string; status?: string; message?: string };
    if (!res.ok) {
      return {
        status: 'failed',
        detail: data.message || `Twilio WhatsApp API error (HTTP ${res.status})`,
      };
    }

    return {
      status: 'sent',
      detail: `Twilio WhatsApp sent to ${to} (status: ${data.status || 'queued'}, sid: ${data.sid || 'n/a'})`,
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: err instanceof Error ? err.message : 'Twilio WhatsApp network error',
    };
  }
}
