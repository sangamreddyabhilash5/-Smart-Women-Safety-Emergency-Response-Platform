import mongoose, { Document, Schema, Types } from 'mongoose';

export type IncidentStatus = 'active' | 'acknowledged' | 'resolved' | 'cancelled';

export interface INotificationAttempt {
  contactId?: Types.ObjectId;
  contactName: string;
  channel: 'email' | 'push' | 'in-app' | 'sms-handoff' | 'sms' | 'voice-call' | 'whatsapp';
  status: 'sent' | 'failed' | 'not-configured' | 'queued-client';
  detail?: string;
  attemptedAt: Date;
}

export interface IEmergencyIncident extends Document {
  userId: Types.ObjectId;
  clientEventId?: string;
  status: IncidentStatus;
  triggerType: 'manual' | 'voice' | 'offline-sync' | 'journey-overdue' | 'low-battery';
  message: string;
  location?: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    addressHint?: string;
  };
  batteryLevel?: number;
  triggeredAt: Date;
  syncedAt?: Date;
  resolvedAt?: Date;
  cancelledAt?: Date;
  acknowledgedBy?: Types.ObjectId;
  acknowledgementNote?: string;
  emergencyServicesContacted: boolean; // Always false unless a real verified dispatch integration exists
  notificationAttempts: INotificationAttempt[];
  createdAt: Date;
  updatedAt: Date;
}

const incidentSchema = new Schema<IEmergencyIncident>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    clientEventId: { type: String, trim: true, maxlength: 100 },
    status: {
      type: String,
      enum: ['active', 'acknowledged', 'resolved', 'cancelled'],
      default: 'active',
      index: true,
    },
    triggerType: {
      type: String,
      enum: ['manual', 'voice', 'offline-sync', 'journey-overdue', 'low-battery'],
      default: 'manual',
    },
    message: { type: String, default: 'Emergency SOS triggered via SafeHer.', maxlength: 500 },
    location: {
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
      accuracy: { type: Number },
      addressHint: { type: String, maxlength: 200 },
    },
    batteryLevel: { type: Number, min: 0, max: 100 },
    triggeredAt: { type: Date, default: Date.now, index: true },
    syncedAt: { type: Date },
    resolvedAt: { type: Date },
    cancelledAt: { type: Date },
    acknowledgedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    acknowledgementNote: { type: String, maxlength: 300 },
    emergencyServicesContacted: { type: Boolean, default: false },
    notificationAttempts: [
      {
        contactId: { type: Schema.Types.ObjectId, ref: 'TrustedContact' },
        contactName: { type: String, required: true },
        channel: {
          type: String,
          enum: ['email', 'push', 'in-app', 'sms-handoff', 'sms', 'voice-call', 'whatsapp'],
          required: true,
        },
        status: {
          type: String,
          enum: ['sent', 'failed', 'not-configured', 'queued-client'],
          required: true,
        },
        detail: { type: String },
        attemptedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

// Prevent duplicate incident creation on offline reconnection sync
incidentSchema.index(
  { userId: 1, clientEventId: 1 },
  { unique: true, partialFilterExpression: { clientEventId: { $type: 'string' } } }
);

export const EmergencyIncident = mongoose.model<IEmergencyIncident>(
  'EmergencyIncident',
  incidentSchema
);
