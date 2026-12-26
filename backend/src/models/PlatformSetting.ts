import mongoose, { Document, Schema } from 'mongoose';

export interface IPlatformSetting extends Document {
  key: string;
  sosCooldownSeconds: number;
  allowPublicRegistration: boolean;
  defaultCheckInMinutes: number;
  requireEmailVerificationForSOS: boolean;
  maintenanceMode: boolean;
  emergencyHelplineText: string;
  updatedBy?: mongoose.Types.ObjectId;
  updatedAt: Date;
}

const platformSettingSchema = new Schema<IPlatformSetting>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    sosCooldownSeconds: { type: Number, default: 10, min: 0, max: 120 },
    allowPublicRegistration: { type: Boolean, default: true },
    defaultCheckInMinutes: { type: Number, default: 15, min: 5, max: 120 },
    requireEmailVerificationForSOS: { type: Boolean, default: false },
    maintenanceMode: { type: Boolean, default: false },
    emergencyHelplineText: {
      type: String,
      default: 'India National Emergency: 112 | Women Helpline: 181 | Police: 100 | Ambulance: 108',
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const PlatformSetting = mongoose.model<IPlatformSetting>(
  'PlatformSetting',
  platformSettingSchema
);
