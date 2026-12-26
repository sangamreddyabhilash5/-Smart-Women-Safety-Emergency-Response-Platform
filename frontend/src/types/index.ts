export type Language = 'en' | 'te' | 'hi';

export interface Coordinates {
  latitude: number;
  longitude: number;
  accuracy?: number;
  updatedAt?: string;
}

export interface BatteryInfo {
  level: number;
  charging: boolean;
  updatedAt?: string;
}

export interface User {
  _id: string;
  id?: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'user' | 'admin';
  isVerified: boolean;
  isActive: boolean;
  language: Language;
  emergencyPhrase: string;
  lowBatteryThreshold: number;
  locationSharingEnabled: boolean;
  saveLocationHistory: boolean;
  lastKnownLocation?: Coordinates;
  lastBattery?: BatteryInfo;
  lastActiveAt?: string;
  createdAt?: string;
}

export interface TrustedContact {
  _id: string;
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  isPrimary: boolean;
  isVerified: boolean;
  permissions: {
    receiveSOS: boolean;
    viewLiveLocation: boolean;
    receiveJourneyAlerts: boolean;
    receiveLowBatteryAlerts: boolean;
  };
}

export interface SafetyGroup {
  id: string;
  _id?: string;
  name: string;
  description: string;
  inviteCode: string;
  memberCount?: number;
  myRole?: 'owner' | 'moderator' | 'member';
  shareLocation?: boolean;
  permissions?: {
    allowMemberLocationSharing: boolean;
    allowMemberSOSAlerts: boolean;
    requireAdminApproval: boolean;
  };
}

export interface NotificationAttempt {
  contactName: string;
  channel: 'email' | 'push' | 'in-app' | 'sms-handoff' | 'sms' | 'voice-call' | 'whatsapp';
  status: 'sent' | 'failed' | 'not-configured' | 'queued-client';
  detail?: string;
  attemptedAt: string;
}

export interface EmergencyIncident {
  _id: string;
  clientEventId?: string;
  status: 'active' | 'acknowledged' | 'resolved' | 'cancelled';
  triggerType: 'manual' | 'voice' | 'offline-sync' | 'journey-overdue' | 'low-battery';
  message: string;
  location?: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    addressHint?: string;
  };
  batteryLevel?: number;
  triggeredAt: string;
  syncedAt?: string;
  resolvedAt?: string;
  cancelledAt?: string;
  emergencyServicesContacted: boolean;
  notificationAttempts: NotificationAttempt[];
  userId?: { _id: string; fullName: string; email: string; phone?: string } | string;
}

export interface OfflineSOSEvent {
  clientEventId: string;
  triggerType: 'manual' | 'voice' | 'offline-sync';
  message: string;
  location?: { latitude: number; longitude: number; accuracy?: number };
  batteryLevel?: number;
  triggeredAt: string;
  syncStatus: 'pending' | 'synced';
  smsHandedOff: boolean;
}

export interface Journey {
  _id: string;
  title: string;
  origin?: { label?: string; latitude: number; longitude: number };
  destination: { label: string; latitude: number; longitude: number };
  currentLocation?: { latitude: number; longitude: number; updatedAt: string };
  startedAt: string;
  expectedArrivalAt: string;
  completedAt?: string;
  checkInIntervalMinutes: number;
  lastCheckInAt: string;
  nextCheckInDueAt: string;
  missedCheckIns: number;
  shareWithTrustedContacts: boolean;
  status: 'active' | 'completed' | 'overdue' | 'cancelled';
  notes?: string;
}

export interface AppNotification {
  _id: string;
  type: string;
  title: string;
  body: string;
  deliveryStatus: string;
  isRead: boolean;
  createdAt: string;
}

export interface CommunityReport {
  _id?: string;
  id?: string;
  title: string;
  description: string;
  category: string;
  severity: 'low' | 'medium' | 'high';
  location: { latitude: number; longitude: number; areaLabel?: string };
  status: string;
  verified?: boolean;
  isVerifiedCommunity?: boolean;
  moderatorNotes?: string;
  imageUrl?: string | null;
  createdAt: string;
  userId?: { fullName: string; email: string };
}

export interface EvidenceItem {
  _id: string;
  title: string;
  description: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
  capturedAt: string;
  incidentId?: { _id: string; status: string; triggerType: string; triggeredAt: string };
}

export interface SafePlace {
  id: string;
  name: string;
  category: 'hospital' | 'police' | 'pharmacy' | 'emergency_center';
  latitude: number;
  longitude: number;
  distanceKm: number;
  address?: string;
  phone?: string;
  openingHours?: string;
  source: 'openstreetmap' | 'community-report';
  verified: boolean;
}
