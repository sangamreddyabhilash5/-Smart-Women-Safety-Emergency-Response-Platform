import crypto from 'crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateInviteCode(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function generateQrToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

export function generateOtp(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}
