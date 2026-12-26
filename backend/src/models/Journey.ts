import mongoose, { Document, Schema, Types } from 'mongoose';

export type JourneyStatus = 'active' | 'completed' | 'overdue' | 'cancelled';

export interface IJourney extends Document {
  userId: Types.ObjectId;
  title: string;
  origin?: {
    label?: string;
    latitude: number;
    longitude: number;
  };
  destination: {
    label: string;
    latitude: number;
    longitude: number;
  };
  currentLocation?: {
    latitude: number;
    longitude: number;
    updatedAt: Date;
  };
  startedAt: Date;
  expectedArrivalAt: Date;
  completedAt?: Date;
  checkInIntervalMinutes: number;
  lastCheckInAt: Date;
  nextCheckInDueAt: Date;
  missedCheckIns: number;
  shareWithTrustedContacts: boolean;
  sharedGroupIds: Types.ObjectId[];
  status: JourneyStatus;
  overdueAlertSent: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const journeySchema = new Schema<IJourney>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    origin: {
      label: { type: String, maxlength: 200 },
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
    },
    destination: {
      label: { type: String, required: true, trim: true, maxlength: 200 },
      latitude: { type: Number, required: true, min: -90, max: 90 },
      longitude: { type: Number, required: true, min: -180, max: 180 },
    },
    currentLocation: {
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
      updatedAt: { type: Date },
    },
    startedAt: { type: Date, default: Date.now },
    expectedArrivalAt: { type: Date, required: true, index: true },
    completedAt: { type: Date },
    checkInIntervalMinutes: { type: Number, default: 15, min: 5, max: 120 },
    lastCheckInAt: { type: Date, default: Date.now },
    nextCheckInDueAt: { type: Date, required: true },
    missedCheckIns: { type: Number, default: 0 },
    shareWithTrustedContacts: { type: Boolean, default: true },
    sharedGroupIds: [{ type: Schema.Types.ObjectId, ref: 'SafetyGroup' }],
    status: {
      type: String,
      enum: ['active', 'completed', 'overdue', 'cancelled'],
      default: 'active',
      index: true,
    },
    overdueAlertSent: { type: Boolean, default: false },
    notes: { type: String, maxlength: 400 },
  },
  { timestamps: true }
);

export const Journey = mongoose.model<IJourney>('Journey', journeySchema);
