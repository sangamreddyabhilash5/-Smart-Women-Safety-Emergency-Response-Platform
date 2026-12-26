import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUser extends Document {
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: 'user' | 'admin';
  isVerified: boolean;
  isActive: boolean;
  avatarUrl?: string;
  language: 'en' | 'te' | 'hi';
  emergencyPhrase: string;
  lowBatteryThreshold: number;
  locationSharingEnabled: boolean;
  saveLocationHistory: boolean;
  fcmTokens: string[];
  emailOtpHash?: string;
  emailOtpExpiresAt?: Date;
  resetOtpHash?: string;
  resetOtpExpiresAt?: Date;
  lastActiveAt: Date;
  lastKnownLocation?: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    updatedAt: Date;
  };
  lastBattery?: {
    level: number;
    charging: boolean;
    updatedAt: Date;
  };
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, required: true, trim: true, maxlength: 25 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    avatarUrl: { type: String, trim: true },
    language: { type: String, enum: ['en', 'te', 'hi'], default: 'en' },
    emergencyPhrase: { type: String, default: 'help me now', trim: true, maxlength: 60 },
    lowBatteryThreshold: { type: Number, default: 20, min: 5, max: 50 },
    locationSharingEnabled: { type: Boolean, default: false },
    saveLocationHistory: { type: Boolean, default: false },
    fcmTokens: { type: [String], default: [], select: false },
    emailOtpHash: { type: String, select: false },
    emailOtpExpiresAt: { type: Date, select: false },
    resetOtpHash: { type: String, select: false },
    resetOtpExpiresAt: { type: Date, select: false },
    lastActiveAt: { type: Date, default: Date.now },
    lastKnownLocation: {
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
      accuracy: { type: Number },
      updatedAt: { type: Date },
    },
    lastBattery: {
      level: { type: Number, min: 0, max: 100 },
      charging: { type: Boolean },
      updatedAt: { type: Date },
    },
  },
  { timestamps: true }
);

userSchema.methods.comparePassword = async function (candidate: string): Promise<boolean> {
  return bcrypt.compare(candidate, this.passwordHash);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    const clean = ret as unknown as Record<string, unknown>;
    delete clean.passwordHash;
    delete clean.emailOtpHash;
    delete clean.emailOtpExpiresAt;
    delete clean.resetOtpHash;
    delete clean.resetOtpExpiresAt;
    delete clean.fcmTokens;
    return clean;
  },
});

export const User = mongoose.model<IUser>('User', userSchema);
