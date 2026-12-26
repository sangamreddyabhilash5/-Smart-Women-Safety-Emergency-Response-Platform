import { Request, Response } from 'express';
import { generateSafetyReply } from '../services/aiService';
import { asyncHandler } from '../utils/errors';

export const chatWithAssistant = asyncHandler(async (req: Request, res: Response) => {
  const { message, language } = req.body;
  const lang = (language || 'en') as 'en' | 'te' | 'hi';
  const result = await generateSafetyReply(message, lang);
  res.json({ success: true, ...result });
});
