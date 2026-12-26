import { Request, Response } from 'express';
import { User } from '../models/User';
import { Location } from '../models/Location';
import { GroupMember } from '../models/GroupMember';
import { emitToGroup } from '../socket/socketManager';
import { AppError, asyncHandler } from '../utils/errors';

export const updateLocation = asyncHandler(async (req: Request, res: Response) => {
  const { latitude, longitude, accuracy, speed, heading, batteryLevel, source } = req.body;
  const user = await User.findById(req.user!.id);
  if (!user) throw new AppError('User not found.', 404);

  const now = new Date();
  user.lastKnownLocation = { latitude, longitude, accuracy, updatedAt: now };
  if (typeof batteryLevel === 'number') {
    user.lastBattery = {
      level: batteryLevel,
      charging: user.lastBattery?.charging ?? false,
      updatedAt: now,
    };
  }
  user.lastActiveAt = now;
  await user.save();

  // Respect user's explicit location history privacy preference
  let savedRecord = null;
  if (user.saveLocationHistory || source === 'offline-sync') {
    savedRecord = await Location.create({
      userId: user._id,
      latitude,
      longitude,
      accuracy,
      speed,
      heading,
      batteryLevel,
      source: source || 'gps',
      isSharing: user.locationSharingEnabled,
      recordedAt: now,
    });
  }

  // Only broadcast to groups if global sharing AND group-level sharing are enabled
  if (user.locationSharingEnabled) {
    const memberships = await GroupMember.find({
      userId: user._id,
      shareLocation: true,
    }).select('groupId');

    for (const m of memberships) {
      emitToGroup(m.groupId.toString(), 'location:member', {
        groupId: m.groupId.toString(),
        userId: user._id.toString(),
        userName: user.fullName,
        latitude,
        longitude,
        accuracy,
        batteryLevel,
        updatedAt: now.toISOString(),
      });
    }
  }

  res.json({
    success: true,
    location: user.lastKnownLocation,
    sharingEnabled: user.locationSharingEnabled,
    savedToHistory: Boolean(savedRecord),
  });
});

export const toggleLocationSharing = asyncHandler(async (req: Request, res: Response) => {
  const enabled = Boolean(req.body.enabled);
  const user = await User.findByIdAndUpdate(
    req.user!.id,
    { locationSharingEnabled: enabled },
    { new: true }
  );
  if (!user) throw new AppError('User not found.', 404);

  if (!enabled) {
    const memberships = await GroupMember.find({ userId: user._id }).select('groupId');
    for (const m of memberships) {
      emitToGroup(m.groupId.toString(), 'location:stopped', {
        groupId: m.groupId.toString(),
        userId: user._id.toString(),
      });
    }
  }

  res.json({
    success: true,
    locationSharingEnabled: user.locationSharingEnabled,
    message: enabled
      ? 'Live location sharing enabled.'
      : 'Live location sharing stopped immediately.',
  });
});

export const getLocationHistory = asyncHandler(async (req: Request, res: Response) => {
  const limit = Math.min(parseInt(String(req.query.limit || '50'), 10), 200);
  const history = await Location.find({ userId: req.user!.id })
    .sort({ recordedAt: -1 })
    .limit(limit);
  res.json({ success: true, history });
});

export const clearLocationHistory = asyncHandler(async (req: Request, res: Response) => {
  const result = await Location.deleteMany({ userId: req.user!.id });
  await User.findByIdAndUpdate(req.user!.id, { $unset: { lastKnownLocation: 1 } });
  res.json({
    success: true,
    deletedCount: result.deletedCount,
    message: 'Your saved location history and last known coordinates have been cleared.',
  });
});

export const getAuthorizedSharedLocations = asyncHandler(async (req: Request, res: Response) => {
  // Fetch all groups the current user belongs to
  const myMemberships = await GroupMember.find({ userId: req.user!.id }).select('groupId');
  const groupIds = myMemberships.map((m) => m.groupId);

  if (groupIds.length === 0) {
    return res.json({ success: true, sharedMembers: [] });
  }

  const peerMembers = await GroupMember.find({
    groupId: { $in: groupIds },
    userId: { $ne: req.user!.id },
    shareLocation: true,
  })
    .populate('userId', 'fullName lastKnownLocation lastBattery locationSharingEnabled')
    .populate('groupId', 'name');

  const sharedMembers = peerMembers
    .map((m) => {
      const u = m.userId as unknown as {
        _id: string;
        fullName: string;
        lastKnownLocation?: { latitude: number; longitude: number; accuracy?: number; updatedAt: Date };
        lastBattery?: { level: number; charging: boolean };
        locationSharingEnabled: boolean;
      };
      const g = m.groupId as unknown as { _id: string; name: string };
      if (!u?.locationSharingEnabled || !u.lastKnownLocation?.latitude) return null;
      return {
        userId: u._id,
        fullName: u.fullName,
        groupId: g._id,
        groupName: g.name,
        location: u.lastKnownLocation,
        battery: u.lastBattery || null,
      };
    })
    .filter(Boolean);

  res.json({ success: true, sharedMembers });
});
