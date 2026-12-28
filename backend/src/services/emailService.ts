import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface EmailResult {
  status: 'sent' | 'failed' | 'not-configured';
  detail?: string;
}

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    return null;
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }
  return cachedTransporter;
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<EmailResult> {
  const transporter = getTransporter();
  if (!transporter) {
    return {
      status: 'not-configured',
      detail: 'SMTP credentials are not configured on the server (set SMTP_HOST, SMTP_USER, SMTP_PASS).',
    };
  }

  try {
    const info = await transporter.sendMail({
      from: env.smtp.from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    return {
      status: 'sent',
      detail: `Accepted by SMTP server (messageId: ${info.messageId})`,
    };
  } catch (err) {
    // Reset cached transporter so credential or connection issues don't stick across warm serverless invocations
    cachedTransporter = null;
    const detail = err instanceof Error ? err.message : 'Unknown email transport error';
    console.error('[EMAIL] Failed to send email:', detail);
    return {
      status: 'failed',
      detail,
    };
  }
}
