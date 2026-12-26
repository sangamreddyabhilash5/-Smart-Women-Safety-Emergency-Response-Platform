import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ITrustedContact extends Document {
  userId: Types.ObjectId;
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
  createdAt: Date;
  updatedAt: Date;
}

const trustedContactSchema = new Schema<ITrustedContact>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    relationship: { type: String, required: true, trim: true, maxlength: 60 },
    phone: { type: String, required: true, trim: true, maxlength: 25 },
    email: { type: String, trim: true, lowercase: true, maxlength: 120 },
    isPrimary: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },
    permissions: {
      receiveSOS: { type: Boolean, default: true },
      viewLiveLocation: { type: Boolean, default: true },
      receiveJourneyAlerts: { type: Boolean, default: true },
      receiveLowBatteryAlerts: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

trustedContactSchema.index({ userId: 1, isPrimary: -1 });

export const TrustedContact = mongoose.model<ITrustedContact>('TrustedContact', trustedContactSchema);
