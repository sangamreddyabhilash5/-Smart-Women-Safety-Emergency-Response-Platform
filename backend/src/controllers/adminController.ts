import { Request, Response } from 'express';
import { User } from '../models/User';
import { EmergencyIncident } from '../models/EmergencyIncident';
import { SafetyGroup } from '../models/SafetyGroup';
import { IncidentReport } from '../models/IncidentReport';
import { AuditLog } from '../models/AuditLog';
import { PlatformSetting } from '../models/PlatformSetting';
import { AppError, asyncHandler } from '../utils/errors';
import { recordAudit } from '../utils/audit';
import { createInAppNotification } from '../services/notificationService';
import { getIntegrationStatus } from '../config/env';

export const getAdminStats = asyncHandler(async (_req: Request, res: Response) => {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    activeUsers,
    totalIncidents,
    activeIncidents,
    resolvedIncidents,
    cancelledIncidents,
    totalGroups,
    totalReports,
    pendingReports,
    recentIncidents,
    reportsByCategory,
    incidentsLast7Days,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isActive: true, lastActiveAt: { $gte: sevenDaysAgo } }),
    EmergencyIncident.countDocuments(),
    EmergencyIncident.countDocuments({ status: 'active' }),
    EmergencyIncident.countDocuments({ status: 'resolved' }),
    EmergencyIncident.countDocuments({ status: 'cancelled' }),
    SafetyGroup.countDocuments({ isActive: true }),
    IncidentReport.countDocuments(),
    IncidentReport.countDocuments({ status: 'pending' }),
    EmergencyIncident.find()
      .populate('userId', 'fullName email')
      .select('status triggerType triggeredAt resolvedAt batteryLevel emergencyServicesContacted')
      .sort({ triggeredAt: -1 })
      .limit(10),
    IncidentReport.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    EmergencyIncident.aggregate([
      { $match: { triggeredAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$triggeredAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  res.json({
    success: true,
    stats: {
      totalUsers,
      activeUsers,
      totalIncidents,
      activeIncidents,
      resolvedIncidents,
      cancelledIncidents,
      totalGroups,
      totalReports,
      pendingReports,
    },
    charts: {
      reportsByCategory: reportsByCategory.map((r) => ({ category: r._id, count: r.count })),
      incidentsLast7Days: incidentsLast7Days.map((i) => ({ date: i._id, count: i.count })),
    },
    recentIncidents,
    integrations: getIntegrationStatus(),
  });
});

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const search = String(req.query.search || '').trim();
  const filter: Record<string, unknown> = {};
  if (search) {
    filter.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  // Note: Do NOT expose private live GPS coordinates to admins in bulk listings
  const users = await User.find(filter)
    .select('fullName email phone role isVerified isActive lastActiveAt createdAt language')
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({ success: true, users });
});

export const updateUserStatus = asyncHandler(async (req: Request, res: Response) => {
  const { isActive, role } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found.', 404);

  if (user._id.toString() === req.user!.id && isActive === false) {
    throw new AppError('Admins cannot deactivate their own account.', 400);
  }

  if (typeof isActive === 'boolean') user.isActive = isActive;
  if (role === 'user' || role === 'admin') user.role = role;
  await user.save();

  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin.user_update',
    targetType: 'User',
    targetId: user._id.toString(),
    summary: `Updated user ${user.email}: active=${user.isActive}, role=${user.role}`,
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'User updated.', user: user.toJSON() });
});

export const listAllIncidents = asyncHandler(async (req: Request, res: Response) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const filter: Record<string, unknown> = {};
  if (status && ['active', 'acknowledged', 'resolved', 'cancelled'].includes(status)) {
    filter.status = status;
  }

  // Privacy: Admins see incident metadata and active-emergency coordinates only, not routine live tracking
  const incidents = await EmergencyIncident.find(filter)
    .populate('userId', 'fullName email phone')
    .sort({ triggeredAt: -1 })
    .limit(100);

  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin.incidents_view',
    targetType: 'EmergencyIncident',
    summary: `Viewed incident records list (filter: ${status || 'all'})`,
    ipAddress: req.ip,
  });

  res.json({ success: true, incidents });
});

export const listAllReports = asyncHandler(async (req: Request, res: Response) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;

  const reports = await IncidentReport.find(filter)
    .populate('userId', 'fullName email')
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({ success: true, reports });
});

export const moderateReport = asyncHandler(async (req: Request, res: Response) => {
  const { status, moderatorNotes } = req.body;
  if (!['pending', 'under_review', 'verified', 'rejected', 'resolved'].includes(status)) {
    throw new AppError('Invalid report status.', 400);
  }

  const report = await IncidentReport.findById(req.params.id);
  if (!report) throw new AppError('Report not found.', 404);

  report.status = status;
  report.moderatorNotes = moderatorNotes;
  report.isVerifiedCommunity = status === 'verified';
  report.reviewedBy = req.user!.id as unknown as typeof report.reviewedBy;
  report.reviewedAt = new Date();
  await report.save();

  await createInAppNotification({
    userId: report.userId.toString(),
    type: 'report_update',
    title: 'Community Report Updated',
    body: `Your report "${report.title}" status is now: ${status.replace('_', ' ')}.`,
    metadata: { reportId: report._id.toString() },
  });

  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: `admin.report_${status}`,
    targetType: 'IncidentReport',
    targetId: report._id.toString(),
    summary: `Moderated report "${report.title}" -> ${status}`,
    ipAddress: req.ip,
  });

  res.json({ success: true, message: `Report marked as ${status}.`, report });
});

export const getAuditLogs = asyncHandler(async (_req: Request, res: Response) => {
  const logs = await AuditLog.find()
    .populate('actorId', 'fullName email role')
    .sort({ createdAt: -1 })
    .limit(100);
  res.json({ success: true, logs });
});

export const getSettings = asyncHandler(async (_req: Request, res: Response) => {
  let settings = await PlatformSetting.findOne({ key: 'global' });
  if (!settings) {
    settings = await PlatformSetting.create({ key: 'global' });
  }
  res.json({ success: true, settings, integrations: getIntegrationStatus() });
});

export const updateSettings = asyncHandler(async (req: Request, res: Response) => {
  const settings = await PlatformSetting.findOneAndUpdate(
    { key: 'global' },
    { $set: { ...req.body, updatedBy: req.user!.id } },
    { new: true, upsert: true, runValidators: true }
  );

  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin.settings_update',
    targetType: 'PlatformSetting',
    summary: 'Updated global platform settings',
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Settings saved.', settings });
});

export const exportSummaryReport = asyncHandler(async (_req: Request, res: Response) => {
  const [users, incidents, reports, groups] = await Promise.all([
    User.countDocuments(),
    EmergencyIncident.find().select('status triggerType triggeredAt resolvedAt'),
    IncidentReport.find().select('category severity status createdAt'),
    SafetyGroup.countDocuments(),
  ]);

  const csvRows = [
    'Metric,Value',
    `Total Users,${users}`,
    `Safety Groups,${groups}`,
    `Total Incidents,${incidents.length}`,
    `Active Incidents,${incidents.filter((i) => i.status === 'active').length}`,
    `Resolved Incidents,${incidents.filter((i) => i.status === 'resolved').length}`,
    `Total Community Reports,${reports.length}`,
    `Verified Community Reports,${reports.filter((r) => r.status === 'verified').length}`,
  ];

  await recordAudit({
    actorId: _req.user!.id,
    actorRole: 'admin',
    action: 'admin.export_report',
    targetType: 'Report',
    summary: 'Exported anonymized analytics summary CSV',
    ipAddress: _req.ip,
  });

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="safeher-analytics-summary.csv"');
  res.send(csvRows.join('\n'));
});
