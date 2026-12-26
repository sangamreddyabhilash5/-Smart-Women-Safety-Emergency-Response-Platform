import { Request, Response } from 'express';
import fs from 'fs';
import { IncidentReport } from '../models/IncidentReport';
import { resolveSafeUploadPath } from '../middleware/upload';
import { AppError, asyncHandler } from '../utils/errors';

export const createReport = asyncHandler(async (req: Request, res: Response) => {
  const { title, description, category, severity, latitude, longitude, areaLabel, isAnonymousPublic } =
    req.body;

  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new AppError('Valid latitude and longitude coordinates are required.', 400);
  }
  if (!title || String(title).trim().length < 4) {
    throw new AppError('Title must be at least 4 characters.', 400);
  }
  if (!description || String(description).trim().length < 10) {
    throw new AppError('Description must be at least 10 characters.', 400);
  }

  const report = await IncidentReport.create({
    userId: req.user!.id,
    title: String(title).trim(),
    description: String(description).trim(),
    category,
    severity: severity || 'medium',
    location: {
      latitude: lat,
      longitude: lng,
      areaLabel: areaLabel ? String(areaLabel).trim() : undefined,
    },
    imageFilename: req.file?.filename,
    isAnonymousPublic: isAnonymousPublic !== 'false' && isAnonymousPublic !== false,
    isVerifiedCommunity: false,
    status: 'pending',
  });

  res.status(201).json({
    success: true,
    message: 'Community report submitted for moderator review.',
    report,
  });
});

export const listPublicReports = asyncHandler(async (req: Request, res: Response) => {
  const reports = await IncidentReport.find({
    status: { $in: ['verified', 'resolved'] },
  })
    .select('title description category severity location status isVerifiedCommunity createdAt imageFilename')
    .sort({ createdAt: -1 })
    .limit(100);

  // Never expose reporter personal identity publicly
  res.json({
    success: true,
    reports: reports.map((r) => ({
      id: r._id,
      title: r.title,
      description: r.description,
      category: r.category,
      severity: r.severity,
      location: r.location,
      status: r.status,
      verified: r.isVerifiedCommunity,
      hasImage: Boolean(r.imageFilename),
      imageUrl: r.imageFilename ? `/api/reports/${r._id}/image` : null,
      createdAt: r.createdAt,
      source: 'community-report',
    })),
  });
});

export const listMyReports = asyncHandler(async (req: Request, res: Response) => {
  const reports = await IncidentReport.find({ userId: req.user!.id }).sort({ createdAt: -1 });
  res.json({ success: true, reports });
});

export const getReportImage = asyncHandler(async (req: Request, res: Response) => {
  const report = await IncidentReport.findById(req.params.id);
  if (!report || !report.imageFilename) {
    throw new AppError('Report image not found.', 404);
  }
  const fullPath = resolveSafeUploadPath(report.imageFilename);
  if (!fs.existsSync(fullPath)) {
    throw new AppError('Stored image file is missing.', 404);
  }
  res.sendFile(fullPath);
});
