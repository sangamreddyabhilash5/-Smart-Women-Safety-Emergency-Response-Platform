import { Request, Response } from 'express';
import { SafetyGroup } from '../models/SafetyGroup';
import { GroupMember } from '../models/GroupMember';
import { AppError, asyncHandler } from '../utils/errors';
import { generateInviteCode } from '../utils/inviteCode';
import { createInAppNotification } from '../services/notificationService';

export const listMyGroups = asyncHandler(async (req: Request, res: Response) => {
  const memberships = await GroupMember.find({ userId: req.user!.id })
    .populate({
      path: 'groupId',
      select: 'name description inviteCode permissions isActive createdBy createdAt',
    })
    .sort({ createdAt: -1 });

  const groups = await Promise.all(
    memberships
      .filter((m) => m.groupId)
      .map(async (m) => {
        const grp = m.groupId as unknown as {
          _id: string;
          name: string;
          description: string;
          inviteCode: string;
          permissions: Record<string, boolean>;
          createdBy: string;
          isActive: boolean;
        };
        const memberCount = await GroupMember.countDocuments({ groupId: grp._id });
        return {
          id: grp._id,
          name: grp.name,
          description: grp.description,
          inviteCode: grp.inviteCode,
          permissions: grp.permissions,
          isActive: grp.isActive,
          memberCount,
          myRole: m.role,
          shareLocation: m.shareLocation,
          joinedAt: m.joinedAt,
        };
      })
  );

  res.json({ success: true, groups });
});

export const createGroup = asyncHandler(async (req: Request, res: Response) => {
  const { name, description, permissions } = req.body;

  let inviteCode = generateInviteCode();
  while (await SafetyGroup.findOne({ inviteCode })) {
    inviteCode = generateInviteCode();
  }

  const group = await SafetyGroup.create({
    name,
    description: description || '',
    createdBy: req.user!.id,
    inviteCode,
    permissions: {
      allowMemberLocationSharing: permissions?.allowMemberLocationSharing ?? true,
      allowMemberSOSAlerts: permissions?.allowMemberSOSAlerts ?? true,
      requireAdminApproval: permissions?.requireAdminApproval ?? false,
    },
  });

  await GroupMember.create({
    groupId: group._id,
    userId: req.user!.id,
    role: 'owner',
    shareLocation: false,
  });

  res.status(201).json({
    success: true,
    message: 'Safety group created.',
    group,
  });
});

export const joinGroup = asyncHandler(async (req: Request, res: Response) => {
  const normalizedCode = req.body.inviteCode.trim().toUpperCase();
  const group = await SafetyGroup.findOne({ inviteCode: normalizedCode, isActive: true });
  if (!group) {
    throw new AppError('Invalid or inactive invitation code.', 404, 'INVALID_INVITE_CODE');
  }

  const existing = await GroupMember.findOne({ groupId: group._id, userId: req.user!.id });
  if (existing) {
    return res.json({ success: true, message: 'You are already a member of this group.', group });
  }

  await GroupMember.create({
    groupId: group._id,
    userId: req.user!.id,
    role: 'member',
    shareLocation: false,
  });

  await createInAppNotification({
    userId: group.createdBy.toString(),
    type: 'group',
    title: 'New Group Member Joined',
    body: `${req.user!.fullName} joined safety group "${group.name}".`,
    metadata: { groupId: group._id.toString() },
  });

  res.status(201).json({ success: true, message: `Joined "${group.name}".`, group });
});

export const getGroupMembers = asyncHandler(async (req: Request, res: Response) => {
  const membership = await GroupMember.findOne({
    groupId: req.params.id,
    userId: req.user!.id,
  });
  if (!membership) {
    throw new AppError('You are not authorized to view members of this group.', 403);
  }

  const group = await SafetyGroup.findById(req.params.id);
  if (!group) throw new AppError('Group not found.', 404);

  const members = await GroupMember.find({ groupId: group._id }).populate(
    'userId',
    'fullName email lastKnownLocation lastBattery locationSharingEnabled lastActiveAt'
  );

  // Only expose live coordinates for members who explicitly enabled BOTH global & group sharing
  const sanitized = members.map((m) => {
    const u = m.userId as unknown as {
      _id: string;
      fullName: string;
      email: string;
      lastKnownLocation?: { latitude: number; longitude: number; accuracy?: number; updatedAt: Date };
      lastBattery?: { level: number; charging: boolean };
      locationSharingEnabled: boolean;
      lastActiveAt: Date;
    };
    const canSeeLoc =
      u._id.toString() === req.user!.id || (m.shareLocation && u.locationSharingEnabled);
    return {
      membershipId: m._id,
      userId: u._id,
      fullName: u.fullName,
      email: u.email,
      role: m.role,
      shareLocation: m.shareLocation,
      locationSharingActive: canSeeLoc && Boolean(u.lastKnownLocation?.latitude),
      location: canSeeLoc ? u.lastKnownLocation : null,
      battery: canSeeLoc ? u.lastBattery : null,
      joinedAt: m.joinedAt,
    };
  });

  res.json({ success: true, group, myRole: membership.role, members: sanitized });
});

export const toggleGroupLocationSharing = asyncHandler(async (req: Request, res: Response) => {
  const membership = await GroupMember.findOne({
    groupId: req.params.id,
    userId: req.user!.id,
  });
  if (!membership) throw new AppError('Not a member of this group.', 403);

  membership.shareLocation = Boolean(req.body.shareLocation);
  await membership.save();

  res.json({
    success: true,
    message: membership.shareLocation
      ? 'Location sharing enabled for this group.'
      : 'Location sharing stopped for this group.',
    shareLocation: membership.shareLocation,
  });
});

export const removeMember = asyncHandler(async (req: Request, res: Response) => {
  const actor = await GroupMember.findOne({ groupId: req.params.id, userId: req.user!.id });
  if (!actor || !['owner', 'moderator'].includes(actor.role)) {
    throw new AppError('Only group owners or moderators can remove members.', 403);
  }
  if (req.params.userId === req.user!.id) {
    throw new AppError('Use leave group to remove yourself.', 400);
  }

  const target = await GroupMember.findOne({
    groupId: req.params.id,
    userId: req.params.userId,
  });
  if (!target) throw new AppError('Member not found in group.', 404);
  if (target.role === 'owner') {
    throw new AppError('Cannot remove the group owner.', 403);
  }

  await target.deleteOne();
  res.json({ success: true, message: 'Member removed from group.' });
});

export const leaveGroup = asyncHandler(async (req: Request, res: Response) => {
  const membership = await GroupMember.findOne({
    groupId: req.params.id,
    userId: req.user!.id,
  });
  if (!membership) throw new AppError('You are not a member of this group.', 404);

  if (membership.role === 'owner') {
    const others = await GroupMember.find({
      groupId: req.params.id,
      userId: { $ne: req.user!.id },
    }).sort({ joinedAt: 1 });
    if (others.length === 0) {
      await SafetyGroup.findByIdAndDelete(req.params.id);
    } else {
      others[0].role = 'owner';
      await others[0].save();
    }
  }

  await membership.deleteOne();
  res.json({ success: true, message: 'You have left the safety group.' });
});

export const regenerateInviteCode = asyncHandler(async (req: Request, res: Response) => {
  const membership = await GroupMember.findOne({
    groupId: req.params.id,
    userId: req.user!.id,
  });
  if (!membership || membership.role !== 'owner') {
    throw new AppError('Only the group owner can regenerate the invite code.', 403);
  }

  let newCode = generateInviteCode();
  while (await SafetyGroup.findOne({ inviteCode: newCode })) {
    newCode = generateInviteCode();
  }
  const group = await SafetyGroup.findByIdAndUpdate(
    req.params.id,
    { inviteCode: newCode },
    { new: true }
  );
  res.json({ success: true, inviteCode: group?.inviteCode });
});
