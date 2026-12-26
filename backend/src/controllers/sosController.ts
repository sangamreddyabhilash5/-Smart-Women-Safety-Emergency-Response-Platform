import { Request, Response } from 'express';
import { EmergencyIncident, INotificationAttempt } from '../models/EmergencyIncident';
import { TrustedContact } from '../models/TrustedContact';
import { GroupMember } from '../models/GroupMember';
import { User } from '../models/User';
import { AppError, asyncHandler } from '../utils/errors';
import { createInAppNotification, notifyContactChannels } from '../services/notificationService';
import { emitToAdmins, emitToGroup, emitToUser } from '../socket/socketManager';
import { recordAudit } from '../utils/audit';

async function createAndDispatchIncident(params: {
  userId: string;
  clientEventId?: string;
  triggerType: 'manual' | 'voice' | 'offline-sync' | 'low-battery';
  message?: string;
  location?: { latitude: number; longitude: number; accuracy?: number; addressHint?: string };
  batteryLevel?: number;
  triggeredAt?: Date;
  syncedAt?: Date;
}) {
  // Idempotency check for offline sync deduplication
  if (params.clientEventId) {
    const existing = await EmergencyIncident.findOne({
      userId: params.userId,
      clientEventId: params.clientEventId,
    });
    if (existing) {
      return { incident: existing, duplicate: true };
    }
  }

  const user = await User.findById(params.userId);
  if (!user) throw new AppError('User not found.', 404);

  const effectiveLocation =
    params.location ||
    (user.lastKnownLocation?.latitude !== undefined
      ? {
          latitude: user.lastKnownLocation.latitude,
          longitude: user.lastKnownLocation.longitude,
          accuracy: user.lastKnownLocation.accuracy,
        }
      : undefined);

  const contacts = await TrustedContact.find({
    userId: user._id,
    'permissions.receiveSOS': true,
  }).sort({ isPrimary: -1 });

  const locLink = effectiveLocation
    ? `https://www.openstreetmap.org/?mlat=${effectiveLocation.latitude}&mlon=${effectiveLocation.longitude}#map=16/${effectiveLocation.latitude}/${effectiveLocation.longitude}`
    : undefined;

  const alertMessage =
    params.message ||
    `Emergency SOS triggered by ${user.fullName}. Please check on them immediately.`;

  const attempts: INotificationAttempt[] = [];
  for (const contact of contacts) {
    const results = await notifyContactChannels({
      ownerName: user.fullName,
      contactName: contact.name,
      contactPhone: contact.phone,
      contactEmail: contact.email,
      subject: `[URGENT] SafeHer SOS Alert from ${user.fullName}`,
      message: alertMessage,
      locationLink: locLink,
      placeCall: true,
    });

    for (const r of results) {
      attempts.push({
        contactId: contact._id,
        contactName: contact.name,
        channel: r.channel,
        status: r.status,
        detail: r.detail,
        attemptedAt: new Date(),
      });
    }
  }

  if (contacts.length === 0) {
    attempts.push({
      contactName: 'No trusted contacts configured',
      channel: 'in-app',
      status: 'not-configured',
      detail: 'Add trusted contacts to send SOS alerts.',
      attemptedAt: new Date(),
    });
  }

  let incident;
  try {
    incident = await EmergencyIncident.create({
      userId: user._id,
      clientEventId: params.clientEventId,
      status: 'active',
      triggerType: params.triggerType,
      message: alertMessage,
      location: effectiveLocation,
      batteryLevel: params.batteryLevel ?? user.lastBattery?.level,
      triggeredAt: params.triggeredAt || new Date(),
      syncedAt: params.syncedAt,
      emergencyServicesContacted: false, // Truthful: no automated police/ambulance dispatch integration
      notificationAttempts: attempts,
    });
  } catch (err) {
    if ((err as { code?: number }).code === 11000 && params.clientEventId) {
      const existing = await EmergencyIncident.findOne({
        userId: params.userId,
        clientEventId: params.clientEventId,
      });
      if (existing) return { incident: existing, duplicate: true };
    }
    throw err;
  }

  await createInAppNotification({
    userId: user._id.toString(),
    type: 'sos',
    title: params.triggerType === 'offline-sync' ? 'Offline SOS Synced' : 'SOS Emergency Active',
    body:
      'Your emergency alert has been recorded. SafeHer does NOT automatically call police/ambulance—dial 112/100/108 directly if you are in danger.',
    metadata: { incidentId: incident._id.toString() },
  });

  // Notify authorized safety group members (in real-time only if group allows SOS alerts)
  const memberships = await GroupMember.find({ userId: user._id }).populate('groupId', 'permissions');
  for (const m of memberships) {
    const grp = m.groupId as unknown as { _id: string; permissions?: { allowMemberSOSAlerts?: boolean } };
    if (grp?.permissions?.allowMemberSOSAlerts !== false) {
      emitToGroup(grp._id.toString(), 'sos:group_alert', {
        incidentId: incident._id.toString(),
        userId: user._id.toString(),
        userName: user.fullName,
        status: incident.status,
        location: effectiveLocation,
        triggeredAt: incident.triggeredAt,
      });
    }
  }

  emitToUser(user._id.toString(), 'sos:updated', incident.toJSON());
  emitToAdmins('admin:incident_new', {
    incidentId: incident._id.toString(),
    status: incident.status,
    triggerType: incident.triggerType,
    triggeredAt: incident.triggeredAt,
  });

  return { incident, duplicate: false };
}

export const triggerSOS = asyncHandler(async (req: Request, res: Response) => {
  const { clientEventId, triggerType, message, location, batteryLevel, triggeredAt } = req.body;

  const { incident, duplicate } = await createAndDispatchIncident({
    userId: req.user!.id,
    clientEventId,
    triggerType: triggerType || 'manual',
    message,
    location,
    batteryLevel,
    triggeredAt: triggeredAt ? new Date(triggeredAt) : new Date(),
  });

  res.status(duplicate ? 200 : 201).json({
    success: true,
    duplicate,
    message: duplicate
      ? 'This SOS event was already recorded (duplicate prevented).'
      : 'SOS incident created and notification attempts logged.',
    incident,
    disclaimer:
      'Emergency services (police/ambulance) have NOT been contacted automatically. Please dial 112 (or your local emergency number) directly.',
  });
});

export const syncOfflineSOS = asyncHandler(async (req: Request, res: Response) => {
  const { events } = req.body as {
    events: Array<{
      clientEventId: string;
      triggerType?: 'manual' | 'voice' | 'offline-sync' | 'low-battery';
      message?: string;
      location?: { latitude: number; longitude: number; accuracy?: number };
      batteryLevel?: number;
      triggeredAt?: string;
    }>;
  };

  const results = [];
  for (const ev of events) {
    const { incident, duplicate } = await createAndDispatchIncident({
      userId: req.user!.id,
      clientEventId: ev.clientEventId,
      triggerType: 'offline-sync',
      message: ev.message,
      location: ev.location,
      batteryLevel: ev.batteryLevel,
      triggeredAt: ev.triggeredAt ? new Date(ev.triggeredAt) : new Date(),
      syncedAt: new Date(),
    });
    results.push({
      clientEventId: ev.clientEventId,
      incidentId: incident._id,
      status: duplicate ? 'duplicate_skipped' : 'synced',
    });
  }

  res.json({
    success: true,
    syncedCount: results.filter((r) => r.status === 'synced').length,
    duplicateCount: results.filter((r) => r.status === 'duplicate_skipped').length,
    results,
  });
});

export const listMyIncidents = asyncHandler(async (req: Request, res: Response) => {
  const incidents = await EmergencyIncident.find({ userId: req.user!.id }).sort({
    triggeredAt: -1,
  });
  res.json({ success: true, incidents });
});

export const getIncidentById = asyncHandler(async (req: Request, res: Response) => {
  const incident = await EmergencyIncident.findById(req.params.id);
  if (!incident) throw new AppError('Emergency incident not found.', 404);

  if (incident.userId.toString() !== req.user!.id && req.user!.role !== 'admin') {
    throw new AppError('Forbidden.', 403);
  }

  res.json({ success: true, incident });
});

export const updateIncidentStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status, note } = req.body as {
    status: 'acknowledged' | 'resolved' | 'cancelled';
    note?: string;
  };
  const incident = await EmergencyIncident.findById(req.params.id);
  if (!incident) throw new AppError('Incident not found.', 404);

  const isOwner = incident.userId.toString() === req.user!.id;
  const isAdmin = req.user!.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError('Not authorized to update this incident.', 403);
  }

  incident.status = status;
  if (note) incident.acknowledgementNote = note;
  if (status === 'acknowledged') incident.acknowledgedBy = req.user!.id as unknown as typeof incident.acknowledgedBy;
  if (status === 'resolved') incident.resolvedAt = new Date();
  if (status === 'cancelled') incident.cancelledAt = new Date();
  await incident.save();

  emitToUser(incident.userId.toString(), 'sos:updated', incident.toJSON());

  if (isAdmin) {
    await recordAudit({
      actorId: req.user!.id,
      actorRole: 'admin',
      action: `incident.${status}`,
      targetType: 'EmergencyIncident',
      targetId: incident._id.toString(),
      summary: `Admin updated incident status to ${status}`,
      ipAddress: req.ip,
    });
  }

  res.json({ success: true, message: `Incident marked as ${status}.`, incident });
});
