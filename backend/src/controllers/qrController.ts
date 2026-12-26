import { Request, Response } from 'express';
import os from 'os';
import QRCode from 'qrcode';
import { EmergencyQR } from '../models/EmergencyQR';
import { TrustedContact } from '../models/TrustedContact';
import { User } from '../models/User';
import { generateQrToken } from '../utils/inviteCode';
import { AppError, asyncHandler } from '../utils/errors';
import { env } from '../config/env';

function resolveQrBaseUrl(): string {
  const base = env.clientUrl.split(',')[0].trim();
  if (env.isProd || (!base.includes('localhost') && !base.includes('127.0.0.1'))) {
    return base;
  }
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        return base.replace(/localhost|127\.0\.0\.1/, net.address);
      }
    }
  }
  return base;
}

export const getMyQR = asyncHandler(async (req: Request, res: Response) => {
  const qr = await EmergencyQR.findOne({ userId: req.user!.id }).populate(
    'selectedContactIds',
    'name relationship phone'
  );

  if (!qr) {
    return res.json({ success: true, qr: null, qrDataUrl: null, publicUrl: null });
  }

  const publicUrl = `${resolveQrBaseUrl()}/qr/${qr.token}`;
  const qrDataUrl = await QRCode.toDataURL(publicUrl, {
    width: 280,
    margin: 2,
    color: { dark: '#581c87', light: '#ffffff' },
  });

  res.json({ success: true, qr, qrDataUrl, publicUrl });
});

export const upsertMyQR = asyncHandler(async (req: Request, res: Response) => {
  const {
    displayName,
    bloodGroup,
    medicalNotes,
    emergencyInstructions,
    selectedContactIds,
    showPhone,
    isActive,
  } = req.body;

  // Ensure selected contacts actually belong to this user
  let validContactIds: string[] = [];
  if (Array.isArray(selectedContactIds) && selectedContactIds.length > 0) {
    const owned = await TrustedContact.find({
      userId: req.user!.id,
      _id: { $in: selectedContactIds },
    }).select('_id');
    validContactIds = owned.map((c) => c._id.toString());
  }

  let qr = await EmergencyQR.findOne({ userId: req.user!.id });
  if (!qr) {
    qr = await EmergencyQR.create({
      userId: req.user!.id,
      token: generateQrToken(),
      displayName,
      bloodGroup,
      medicalNotes,
      emergencyInstructions,
      selectedContactIds: validContactIds,
      showPhone: Boolean(showPhone),
      isActive: isActive ?? true,
    });
  } else {
    qr.displayName = displayName;
    qr.bloodGroup = bloodGroup;
    qr.medicalNotes = medicalNotes;
    qr.emergencyInstructions = emergencyInstructions;
    qr.selectedContactIds = validContactIds as unknown as typeof qr.selectedContactIds;
    if (typeof showPhone === 'boolean') qr.showPhone = showPhone;
    if (typeof isActive === 'boolean') {
      qr.isActive = isActive;
      qr.revokedAt = isActive ? undefined : new Date();
    }
    await qr.save();
  }

  const publicUrl = `${resolveQrBaseUrl()}/qr/${qr.token}`;
  const qrDataUrl = await QRCode.toDataURL(publicUrl, {
    width: 280,
    margin: 2,
    color: { dark: '#581c87', light: '#ffffff' },
  });

  res.json({ success: true, message: 'Emergency QR card saved.', qr, qrDataUrl, publicUrl });
});

export const rotateQrToken = asyncHandler(async (req: Request, res: Response) => {
  const qr = await EmergencyQR.findOne({ userId: req.user!.id });
  if (!qr) throw new AppError('Create an emergency QR card first.', 404);

  qr.token = generateQrToken();
  qr.isActive = true;
  qr.revokedAt = undefined;
  qr.scanCount = 0;
  await qr.save();

  const publicUrl = `${resolveQrBaseUrl()}/qr/${qr.token}`;
  const qrDataUrl = await QRCode.toDataURL(publicUrl, { width: 280, margin: 2 });

  res.json({
    success: true,
    message: 'Previous QR code revoked and new code generated.',
    qr,
    qrDataUrl,
    publicUrl,
  });
});

export const getPublicQRInfo = asyncHandler(async (req: Request, res: Response) => {
  const qr = await EmergencyQR.findOne({ token: req.params.token }).populate(
    'selectedContactIds',
    'name relationship phone'
  );
  if (!qr || !qr.isActive) {
    throw new AppError('This emergency QR card is invalid or has been revoked.', 404);
  }

  qr.scanCount += 1;
  qr.lastScannedAt = new Date();
  await qr.save();

  let phone: string | undefined;
  if (qr.showPhone) {
    const owner = await User.findById(qr.userId).select('phone');
    phone = owner?.phone;
  }

  // Strictly return ONLY the fields the user explicitly chose to share
  res.json({
    success: true,
    card: {
      displayName: qr.displayName,
      phone,
      bloodGroup: qr.bloodGroup,
      medicalNotes: qr.medicalNotes,
      emergencyInstructions: qr.emergencyInstructions,
      contacts: qr.selectedContactIds,
      updatedAt: qr.updatedAt,
    },
  });
});
