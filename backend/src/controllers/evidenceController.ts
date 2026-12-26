import { Request, Response } from 'express';
import fs from 'fs';
import crypto from 'crypto';
import { Evidence } from '../models/Evidence';
import { EmergencyIncident } from '../models/EmergencyIncident';
import { resolveSafeUploadPath } from '../middleware/upload';
import { AppError, asyncHandler } from '../utils/errors';
import { recordAudit } from '../utils/audit';

export const listEvidence = asyncHandler(async (req: Request, res: Response) => {
  const items = await Evidence.find({ userId: req.user!.id })
    .populate('incidentId', 'status triggerType triggeredAt')
    .sort({ createdAt: -1 });
  res.json({ success: true, evidence: items });
});

export const uploadEvidence = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new AppError('Please attach an evidence file.', 400, 'FILE_REQUIRED');
  }

  const { title, description, incidentId, capturedAt } = req.body;
  if (!title || String(title).trim().length < 2) {
    fs.unlink(req.file.path, () => {});
    throw new AppError('Evidence title is required.', 400);
  }

  if (incidentId) {
    const incident = await EmergencyIncident.findOne({ _id: incidentId, userId: req.user!.id });
    if (!incident) {
      fs.unlink(req.file.path, () => {});
      throw new AppError('Referenced emergency incident not found or unauthorized.', 404);
    }
  }

  const fileBuffer = fs.readFileSync(req.file.path);
  const sha256Hash = crypto.createHash('sha256').update(fileBuffer).digest('hex');

  const doc = await Evidence.create({
    userId: req.user!.id,
    incidentId: incidentId || undefined,
    title: String(title).trim(),
    description: description ? String(description).trim() : '',
    originalName: req.file.originalname,
    storedFilename: req.file.filename,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    sha256Hash,
    capturedAt: capturedAt ? new Date(capturedAt) : new Date(),
  });

  await recordAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'evidence.upload',
    targetType: 'Evidence',
    targetId: doc._id.toString(),
    summary: `Uploaded encrypted-access evidence "${doc.title}" (${doc.mimeType})`,
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, message: 'Evidence stored securely.', evidence: doc });
});

export const downloadEvidence = asyncHandler(async (req: Request, res: Response) => {
  const item = await Evidence.findById(req.params.id);
  if (!item) throw new AppError('Evidence record not found.', 404);

  if (item.userId.toString() !== req.user!.id && req.user!.role !== 'admin') {
    throw new AppError('Unauthorized to access this evidence file.', 403);
  }

  const fullPath = resolveSafeUploadPath(item.storedFilename);
  if (!fs.existsSync(fullPath)) {
    throw new AppError('File not found on server storage.', 404);
  }

  res.setHeader('Content-Type', item.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(item.originalName)}"`);
  res.sendFile(fullPath);
});

export const deleteEvidence = asyncHandler(async (req: Request, res: Response) => {
  const item = await Evidence.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!item) throw new AppError('Evidence record not found.', 404);

  const fullPath = resolveSafeUploadPath(item.storedFilename);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
  await item.deleteOne();

  await recordAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'evidence.delete',
    targetType: 'Evidence',
    targetId: item._id.toString(),
    summary: `Deleted evidence "${item.title}"`,
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Evidence permanently deleted.' });
});
