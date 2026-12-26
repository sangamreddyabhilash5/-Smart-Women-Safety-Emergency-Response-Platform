import { Request, Response } from 'express';
import { User } from '../models/User';
import { TrustedContact } from '../models/TrustedContact';
import { EmergencyIncident } from '../models/EmergencyIncident';
import { Journey } from '../models/Journey';
import { GroupMember } from '../models/GroupMember';
import { Notification } from '../models/Notification';
import { AppError, asyncHandler } from '../utils/errors';
import { createInAppNotification, notifyContactChannels } from '../services/notificationService';

export const getDashboardSummary = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const [user, contacts, memberships, activeJourney, recentIncidents, notifications, unreadCount] =
    await Promise.all([
      User.findById(userId),
      TrustedContact.find({ userId }).sort({ isPrimary: -1, createdAt: -1 }),
      GroupMember.find({ userId }).populate('groupId', 'name description inviteCode isActive'),
      Journey.findOne({ userId, status: { $in: ['active', 'overdue'] } }).sort({ createdAt: -1 }),
      EmergencyIncident.find({ userId }).sort({ triggeredAt: -1 }).limit(5),
      Notification.find({ userId }).sort({ createdAt: -1 }).limit(8),
      Notification.countDocuments({ userId, isRead: false }),
    ]);

  if (!user) throw new AppError('User not found.', 404);

  const activeIncident = recentIncidents.find((i) => i.status === 'active') || null;

  res.json({
    success: true,
    dashboard: {
      user: user.toJSON(),
      trustedContactsCount: contacts.length,
      trustedContacts: contacts.slice(0, 5),
      groupsCount: memberships.length,
      groups: memberships.map((m) => ({
        membershipId: m._id,
        role: m.role,
        shareLocation: m.shareLocation,
        group: m.groupId,
      })),
      activeJourney,
      activeIncident,
      recentIncidents,
      recentNotifications: notifications,
      unreadNotifications: unreadCount,
    },
  });
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findByIdAndUpdate(
    req.user!.id,
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!user) throw new AppError('User not found.', 404);

  res.json({ success: true, message: 'Profile updated.', user: user.toJSON() });
});

export const registerFcmToken = asyncHandler(async (req: Request, res: Response) => {
  const { token } = req.body;
  await User.findByIdAndUpdate(req.user!.id, {
    $addToSet: { fcmTokens: token },
  });
  res.json({ success: true, message: 'Device push token registered.' });
});

export const updateBatteryStatus = asyncHandler(async (req: Request, res: Response) => {
  const { level, charging, location } = req.body;
  const user = await User.findById(req.user!.id);
  if (!user) throw new AppError('User not found.', 404);

  const prevLevel = user.lastBattery?.level;
  user.lastBattery = { level, charging, updatedAt: new Date() };
  if (location) {
    user.lastKnownLocation = {
      latitude: location.latitude,
      longitude: location.longitude,
      accuracy: location.accuracy,
      updatedAt: new Date(),
    };
  }
  await user.save();

  let alertTriggered = false;
  if (!charging && level <= user.lowBatteryThreshold && (prevLevel === undefined || prevLevel > user.lowBatteryThreshold)) {
    alertTriggered = true;
    await createInAppNotification({
      userId: user._id.toString(),
      type: 'low_battery',
      title: `Low Battery Warning (${level}%)`,
      body: `Battery dropped to ${level}%. Last available location saved and trusted contacts notified where configured.`,
    });

    const contacts = await TrustedContact.find({
      userId: user._id,
      'permissions.receiveLowBatteryAlerts': true,
    });
    const loc = location || user.lastKnownLocation;
    const locLink = loc
      ? `https://www.openstreetmap.org/?mlat=${loc.latitude}&mlon=${loc.longitude}#map=16/${loc.latitude}/${loc.longitude}`
      : undefined;

    for (const contact of contacts) {
      await notifyContactChannels({
        ownerName: user.fullName,
        contactName: contact.name,
        contactEmail: contact.email,
        subject: `[SafeHer] Low Battery Alert (${level}%) for ${user.fullName}`,
        message: `${user.fullName}'s device battery is at ${level}% and not charging.`,
        locationLink: locLink,
      });
    }
  }

  res.json({
    success: true,
    battery: user.lastBattery,
    lowBatteryThreshold: user.lowBatteryThreshold,
    alertTriggered,
  });
});
