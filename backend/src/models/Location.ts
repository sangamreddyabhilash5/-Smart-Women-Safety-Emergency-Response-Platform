import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILocation extends Document {
  userId: Types.ObjectId;
  groupId?: Types.ObjectId;
  latitude: number;
  longitude: number;
  accuracy?: number;
  speed?: number;
  heading?: number;
  source: 'gps' | 'manual' | 'offline-sync';
  batteryLevel?: number;
  isSharing: boolean;
  recordedAt: Date;
  createdAt: Date;
}

const locationSchema = new Schema<ILocation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    groupId: { type: Schema.Types.ObjectId, ref: 'SafetyGroup', index: true },
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
    accuracy: { type: Number, min: 0 },
    speed: { type: Number, min: 0 },
    heading: { type: Number, min: 0, max: 360 },
    source: { type: String, enum: ['gps', 'manual', 'offline-sync'], default: 'gps' },
    batteryLevel: { type: Number, min: 0, max: 100 },
    isSharing: { type: Boolean, default: true },
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

locationSchema.index({ userId: 1, recordedAt: -1 });
locationSchema.index({ recordedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 }); // 30-day TTL for privacy

export const Location = mongoose.model<ILocation>('Location', locationSchema);
