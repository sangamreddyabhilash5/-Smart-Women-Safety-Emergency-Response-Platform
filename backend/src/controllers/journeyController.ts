import { Request, Response } from 'express';
import { Journey } from '../models/Journey';
import { AppError, asyncHandler } from '../utils/errors';
import { emitToGroup } from '../socket/socketManager';
import { checkOverdueJourneys } from '../services/journeyMonitor';

export const listJourneys = asyncHandler(async (req: Request, res: Response) => {
  const journeys = await Journey.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(50);
  res.json({ success: true, journeys });
});

export const startJourney = asyncHandler(async (req: Request, res: Response) => {
  const {
    title,
    origin,
    destination,
    expectedArrivalAt,
    checkInIntervalMinutes,
    shareWithTrustedContacts,
    sharedGroupIds,
    notes,
  } = req.body;

  const etaDate = new Date(expectedArrivalAt);
  if (Number.isNaN(etaDate.getTime()) || etaDate <= new Date()) {
    throw new AppError('Expected arrival time must be a valid future date/time.', 400);
  }

  const interval = checkInIntervalMinutes || 15;
  const now = new Date();
  const nextDue = new Date(Math.min(etaDate.getTime(), now.getTime() + interval * 60 * 1000));

  const journey = await Journey.create({
    userId: req.user!.id,
    title,
    origin,
    destination,
    currentLocation: origin
      ? { latitude: origin.latitude, longitude: origin.longitude, updatedAt: now }
      : undefined,
    startedAt: now,
    expectedArrivalAt: etaDate,
    checkInIntervalMinutes: interval,
    lastCheckInAt: now,
    nextCheckInDueAt: nextDue,
    shareWithTrustedContacts: shareWithTrustedContacts ?? true,
    sharedGroupIds: sharedGroupIds || [],
    status: 'active',
    notes,
  });

  for (const gid of journey.sharedGroupIds) {
    emitToGroup(gid.toString(), 'journey:started', {
      journeyId: journey._id.toString(),
      userId: req.user!.id,
      userName: req.user!.fullName,
      title: journey.title,
      destination: journey.destination,
      expectedArrivalAt: journey.expectedArrivalAt,
    });
  }

  res.status(201).json({ success: true, message: 'Smart journey monitoring started.', journey });
});

export const updateJourneyProgress = asyncHandler(async (req: Request, res: Response) => {
  const { latitude, longitude } = req.body;
  const journey = await Journey.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!journey) throw new AppError('Journey not found.', 404);

  journey.currentLocation = { latitude, longitude, updatedAt: new Date() };
  await journey.save();

  for (const gid of journey.sharedGroupIds) {
    emitToGroup(gid.toString(), 'journey:location', {
      journeyId: journey._id.toString(),
      userId: req.user!.id,
      latitude,
      longitude,
      updatedAt: journey.currentLocation.updatedAt,
    });
  }

  res.json({ success: true, journey });
});

export const checkInJourney = asyncHandler(async (req: Request, res: Response) => {
  const journey = await Journey.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!journey) throw new AppError('Journey not found.', 404);
  if (!['active', 'overdue'].includes(journey.status)) {
    throw new AppError('Journey is already closed.', 400);
  }

  const now = new Date();
  journey.lastCheckInAt = now;
  journey.nextCheckInDueAt = new Date(
    Math.min(
      journey.expectedArrivalAt.getTime(),
      now.getTime() + journey.checkInIntervalMinutes * 60 * 1000
    )
  );
  journey.status = 'active';
  journey.overdueAlertSent = false;
  await journey.save();

  res.json({ success: true, message: 'Safety check-in confirmed.', journey });
});

export const completeJourney = asyncHandler(async (req: Request, res: Response) => {
  const journey = await Journey.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!journey) throw new AppError('Journey not found.', 404);

  journey.status = 'completed';
  journey.completedAt = new Date();
  await journey.save();

  res.json({ success: true, message: 'Journey marked as completed safely.', journey });
});

export const cancelJourney = asyncHandler(async (req: Request, res: Response) => {
  const journey = await Journey.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!journey) throw new AppError('Journey not found.', 404);

  journey.status = 'cancelled';
  await journey.save();

  res.json({ success: true, message: 'Journey cancelled.', journey });
});

export const triggerOverdueCheck = asyncHandler(async (_req: Request, res: Response) => {
  const flaggedCount = await checkOverdueJourneys();
  res.json({ success: true, flaggedCount });
});

export const extendJourneyTimer = asyncHandler(async (req: Request, res: Response) => {
  const extraMinutes = Math.min(Math.max(Number(req.body?.minutes) || 15, 5), 120);
  const journey = await Journey.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!journey) throw new AppError('Journey not found.', 404);
  if (!['active', 'overdue'].includes(journey.status)) {
    throw new AppError('Journey is already closed.', 400);
  }

  const baseTime = Math.max(Date.now(), journey.expectedArrivalAt.getTime());
  journey.expectedArrivalAt = new Date(baseTime + extraMinutes * 60 * 1000);
  journey.nextCheckInDueAt = new Date(
    Math.min(
      journey.expectedArrivalAt.getTime(),
      Date.now() + journey.checkInIntervalMinutes * 60 * 1000
    )
  );
  journey.status = 'active';
  journey.overdueAlertSent = false;
  await journey.save();

  res.json({
    success: true,
    message: `Journey timer extended by ${extraMinutes} minutes.`,
    journey,
  });
});

export const checkMyJourneyTimer = asyncHandler(async (req: Request, res: Response) => {
  const journey = await Journey.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!journey) throw new AppError('Journey not found.', 404);

  const flaggedCount = await checkOverdueJourneys();
  const updated = await Journey.findById(journey._id);
  res.json({ success: true, flaggedCount, journey: updated });
});
