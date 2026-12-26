import { Notification, NotificationType } from '../models/Notification';
import { User } from '../models/User';
import { sendEmail } from './emailService';
import { sendPushNotification } from './pushService';
import { placeEmergencyVoiceCall, sendEmergencySms, sendEmergencyWhatsApp } from './telephonyService';
import { emitToUser } from '../socket/socketManager';
import { env } from '../config/env';

export async function createInAppNotification(params: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
}) {
  const doc = await Notification.create({
    userId: params.userId,
    type: params.type,
    title: params.title,
    body: params.body,
    channel: 'in-app',
    deliveryStatus: 'delivered',
    metadata: params.metadata,
  });

  emitToUser(params.userId, 'notification:new', doc.toJSON());
  return doc;
}

export async function notifyContactChannels(params: {
  ownerName: string;
  contactName: string;
  contactPhone?: string;
  contactEmail?: string;
  subject: string;
  message: string;
  locationLink?: string;
  placeCall?: boolean;
}): Promise<
  Array<{
    channel: 'email' | 'push' | 'sms-handoff' | 'sms' | 'voice-call' | 'whatsapp';
    status: 'sent' | 'failed' | 'not-configured' | 'queued-client';
    detail?: string;
  }>
> {
  const results: Array<{
    channel: 'email' | 'push' | 'sms-handoff' | 'sms' | 'voice-call' | 'whatsapp';
    status: 'sent' | 'failed' | 'not-configured' | 'queued-client';
    detail?: string;
  }> = [];

  if (params.contactPhone) {
    const alertText = `[SafeHer SOS] ${params.ownerName}: ${params.message}${
      params.locationLink ? ` Location: ${params.locationLink}` : ''
    }`;

    const waRes = await sendEmergencyWhatsApp({
      toPhone: params.contactPhone,
      body: alertText,
    });
    results.push({
      channel: 'whatsapp',
      status: waRes.status,
      detail: waRes.detail,
    });

    const smsRes = await sendEmergencySms({
      toPhone: params.contactPhone,
      body: alertText,
    });
    results.push({
      channel: 'sms',
      status: smsRes.status,
      detail: smsRes.detail,
    });

    if (params.placeCall && env.twilio.autoCallOnSos) {
      const callRes = await placeEmergencyVoiceCall({
        toPhone: params.contactPhone,
        ownerName: params.ownerName,
        message: params.message,
        locationLink: params.locationLink,
      });
      results.push({
        channel: 'voice-call',
        status: callRes.status,
        detail: callRes.detail,
      });
    }
  }

  if (params.contactEmail) {
    const emailRes = await sendEmail({
      to: params.contactEmail,
      subject: params.subject,
      text: `${params.message}${params.locationLink ? `\nLocation: ${params.locationLink}` : ''}\n\nNote: SafeHer does NOT automatically contact police or ambulance services. Contact local emergency services (e.g., 112) directly if needed.`,
    });
    results.push({
      channel: 'email',
      status: emailRes.status,
      detail: emailRes.detail,
    });

    // If the contact email matches a registered SafeHer user, also deliver in-app & try FCM
    const matchedUser = await User.findOne({ email: params.contactEmail.toLowerCase() }).select(
      '_id fcmTokens'
    );
    if (matchedUser) {
      await createInAppNotification({
        userId: matchedUser._id.toString(),
        type: 'sos',
        title: params.subject,
        body: `${params.message}${params.locationLink ? ` (${params.locationLink})` : ''}`,
      });
      const pushRes = await sendPushNotification({
        tokens: matchedUser.fcmTokens || [],
        title: params.subject,
        body: params.message,
      });
      results.push({
        channel: 'push',
        status: pushRes.status,
        detail: pushRes.detail,
      });
    }
  } else {
    results.push({
      channel: 'email',
      status: 'not-configured',
      detail: `No email address saved for ${params.contactName}.`,
    });
  }

  return results;
}
