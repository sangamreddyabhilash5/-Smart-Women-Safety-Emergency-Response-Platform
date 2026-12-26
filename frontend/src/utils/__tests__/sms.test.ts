import { describe, it, expect } from 'vitest';
import { buildEmergencySmsBody, buildSmsUri, buildWhatsAppUri } from '../sms';
import { getTranslator } from '../../i18n/translations';
import type { TrustedContact } from '../../types';

describe('SafeHer Frontend Utilities', () => {
  it('builds emergency SMS body with GPS coordinates and map link', () => {
    const body = buildEmergencySmsBody({
      userName: 'Ananya',
      message: 'Need urgent help!',
      location: { latitude: 17.385, longitude: 78.4867 },
    });
    expect(body).toContain('Need urgent help!');
    expect(body).toContain('17.385000, 78.486700');
    expect(body).toContain('openstreetmap.org');
  });

  it('builds sms: URI with sanitized contact numbers', () => {
    const contacts = [
      {
        _id: '1',
        name: 'Mom',
        relationship: 'Mother',
        phone: '+91 98765-43210',
        isPrimary: true,
        isVerified: true,
        permissions: {
          receiveSOS: true,
          viewLiveLocation: true,
          receiveJourneyAlerts: true,
          receiveLowBatteryAlerts: true,
        },
      },
    ] satisfies TrustedContact[];
    const uri = buildSmsUri(contacts, 'Help me');
    expect(uri.startsWith('sms:+919876543210')).toBe(true);
    expect(uri).toContain('Help%20me');
  });

  it('builds WhatsApp URI with country code and encoded emergency text', () => {
    const wa = buildWhatsAppUri('6301049925', 'Emergency! 17.68, 83.23');
    expect(wa).toContain('phone=916301049925');
    expect(wa).toContain('Emergency');
  });

  it('provides English, Telugu, and Hindi translations', () => {
    expect(getTranslator('en').nav.sos).toBe('Emergency SOS');
    expect(getTranslator('te').nav.sos).toContain('SOS');
    expect(getTranslator('hi').nav.sos).toContain('SOS');
  });
});
