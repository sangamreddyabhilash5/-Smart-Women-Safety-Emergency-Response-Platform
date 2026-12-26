import { Journey } from '../models/Journey';
import { EmergencyIncident } from '../models/EmergencyIncident';
import { TrustedContact } from '../models/TrustedContact';
import { User } from '../models/User';
import { createInAppNotification, notifyContactChannels } from './notificationService';
import { emitToUser, emitToGroup } from '../socket/socketManager';

let intervalHandle: NodeJS.Timeout | null = null;

export async function checkOverdueJourneys(): Promise<number> {
  const now = new Date();
  const overdueJourneys = await Journey.find({
    status: 'active',
    overdueAlertSent: false,
    $or: [{ expectedArrivalAt: { $lt: now } }, { nextCheckInDueAt: { $lt: now } }],
  });

  let flagged = 0;

  for (const journey of overdueJourneys) {
    const isPastEta = journey.expectedArrivalAt < now;
    journey.missedCheckIns += 1;
    journey.status = 'overdue';
    journey.overdueAlertSent = true;
    await journey.save();
    flagged += 1;

    const owner = await User.findById(journey.userId).select('fullName');
    const ownerName = owner?.fullName || 'SafeHer user';
    const reason = isPastEta
      ? `Journey "${journey.title}" passed its expected arrival time.`
      : `Missed scheduled safety check-in for journey "${journey.title}".`;

    await createInAppNotification({
      userId: journey.userId.toString(),
      type: 'journey_overdue',
      title: 'Journey Check-In Overdue',
      body: `${reason} Tap to confirm you are safe or complete the journey.`,
      metadata: { journeyId: journey._id.toString() },
    });

    emitToUser(journey.userId.toString(), 'journey:overdue', journey.toJSON());
    for (const groupId of journey.sharedGroupIds || []) {
      emitToGroup(groupId.toString(), 'journey:overdue', {
        journeyId: journey._id.toString(),
        userId: journey.userId.toString(),
        userName: ownerName,
        title: journey.title,
        reason,
      });
    }

    if (journey.shareWithTrustedContacts) {
      const contacts = await TrustedContact.find({
        userId: journey.userId,
        'permissions.receiveJourneyAlerts': true,
      });
      const coords = journey.currentLocation || journey.origin;
      const locLink = coords
        ? `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}`
        : undefined;

      const attempts = [];
      for (const c of contacts) {
        const res = await notifyContactChannels({
          ownerName,
          contactName: c.name,
          contactPhone: c.phone,
          contactEmail: c.email,
          subject: `[SafeHer] Overdue Journey Alert for ${ownerName}`,
          message: `${reason} Destination: ${journey.destination.label}.`,
          locationLink: locLink,
        });
        for (const r of res) {
          attempts.push({
            contactId: c._id,
            contactName: c.name,
            channel: r.channel,
            status: r.status,
            detail: r.detail,
            attemptedAt: new Date(),
          });
        }
      }

      if (isPastEta) {
        await EmergencyIncident.create({
          userId: journey.userId,
          triggerType: 'journey-overdue',
          status: 'active',
          message: reason,
          location: coords
            ? { latitude: coords.latitude, longitude: coords.longitude }
            : undefined,
          emergencyServicesContacted: false,
          notificationAttempts: attempts,
        });
      }
    }
  }

  return flagged;
}

export function startJourneyMonitor(): void {
  if (intervalHandle) return;
  intervalHandle = setInterval(() => {
    checkOverdueJourneys().catch((err) =>
      console.error('[JourneyMonitor] Error checking overdue journeys:', err)
    );
  }, 60 * 1000);
}

export function stopJourneyMonitor(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}
