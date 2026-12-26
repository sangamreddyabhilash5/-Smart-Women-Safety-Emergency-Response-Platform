import type { Coordinates, TrustedContact } from '../types';

export function buildEmergencySmsBody(params: {
  userName: string;
  message?: string;
  location?: Coordinates | null;
}): string {
  const base = params.message?.trim() || `EMERGENCY! I am ${params.userName} and I need help immediately.`;
  if (params.location) {
    const lat = params.location.latitude.toFixed(6);
    const lng = params.location.longitude.toFixed(6);
    const googleMapUrl = `https://www.google.com/maps?q=${lat},${lng}`;
    const osmUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
    return `${base}\n\nMy Live GPS: ${lat}, ${lng}\nGoogle Maps: ${googleMapUrl}\nOpenStreetMap: ${osmUrl}\n\nSent via SafeHer SOS — please call me back immediately.`;
  }
  return `${base}\nLocation unavailable.\nSent via SafeHer SOS.`;
}

export function normalizeDialPhone(raw: string): string {
  return raw.replace(/[^+\d]/g, '');
}

export function normalizeWhatsAppDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUri(phone: string, body: string): string {
  const waDigits = normalizeWhatsAppDigits(phone);
  return `https://api.whatsapp.com/send?phone=${waDigits}&text=${encodeURIComponent(body)}`;
}

export function buildWhatsAppWebUri(phone: string, body: string): string {
  const waDigits = normalizeWhatsAppDigits(phone);
  return `https://web.whatsapp.com/send?phone=${waDigits}&text=${encodeURIComponent(body)}`;
}

export function buildWhatsAppAppUri(phone: string, body: string): string {
  const waDigits = normalizeWhatsAppDigits(phone);
  return `whatsapp://send?phone=${waDigits}&text=${encodeURIComponent(body)}`;
}

/**
 * Generates an `sms:` URI for user-confirmed handoff to the native SMS composer.
 * Note: Browsers CANNOT automatically transmit SMS messages or verify delivery.
 */
export function buildSmsUri(contacts: TrustedContact[], body: string): string {
  const numbers = contacts
    .map((c) => normalizeDialPhone(c.phone))
    .filter(Boolean)
    .join(',');
  const encodedBody = encodeURIComponent(body);
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const sep = isIOS ? '&' : '?';
  return `sms:${numbers}${sep}body=${encodedBody}`;
}
