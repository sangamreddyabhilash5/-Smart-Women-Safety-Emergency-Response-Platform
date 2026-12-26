import { Request, Response } from 'express';
import { TrustedContact } from '../models/TrustedContact';
import { AppError, asyncHandler } from '../utils/errors';

export const listContacts = asyncHandler(async (req: Request, res: Response) => {
  const contacts = await TrustedContact.find({ userId: req.user!.id }).sort({
    isPrimary: -1,
    createdAt: -1,
  });
  res.json({ success: true, contacts });
});

export const createContact = asyncHandler(async (req: Request, res: Response) => {
  const { isPrimary, email, ...rest } = req.body;

  if (isPrimary) {
    await TrustedContact.updateMany({ userId: req.user!.id }, { $set: { isPrimary: false } });
  }

  const contact = await TrustedContact.create({
    ...rest,
    email: email || undefined,
    isPrimary: Boolean(isPrimary),
    userId: req.user!.id,
  });

  res.status(201).json({ success: true, message: 'Trusted contact added.', contact });
});

export const updateContact = asyncHandler(async (req: Request, res: Response) => {
  const { isPrimary, email, ...rest } = req.body;
  const contact = await TrustedContact.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!contact) throw new AppError('Trusted contact not found.', 404);

  if (isPrimary) {
    await TrustedContact.updateMany(
      { userId: req.user!.id, _id: { $ne: contact._id } },
      { $set: { isPrimary: false } }
    );
  }

  Object.assign(contact, rest);
  if (typeof isPrimary === 'boolean') contact.isPrimary = isPrimary;
  if (email !== undefined) contact.email = email || undefined;
  await contact.save();

  res.json({ success: true, message: 'Trusted contact updated.', contact });
});

export const verifyContact = asyncHandler(async (req: Request, res: Response) => {
  const contact = await TrustedContact.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!contact) throw new AppError('Trusted contact not found.', 404);

  contact.isVerified = true;
  await contact.save();

  res.json({
    success: true,
    message: 'Contact marked as verified by you.',
    contact,
  });
});

export const deleteContact = asyncHandler(async (req: Request, res: Response) => {
  const deleted = await TrustedContact.findOneAndDelete({
    _id: req.params.id,
    userId: req.user!.id,
  });
  if (!deleted) throw new AppError('Trusted contact not found.', 404);

  res.json({ success: true, message: 'Trusted contact removed.' });
});
