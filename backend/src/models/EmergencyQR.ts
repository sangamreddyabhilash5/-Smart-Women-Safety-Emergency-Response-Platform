import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IEmergencyQR extends Document {
  userId: Types.ObjectId;
  token: string;
  isActive: boolean;
  displayName: string;
  bloodGroup?: string;
  medicalNotes?: string;
  emergencyInstructions?: string;
  selectedContactIds: Types.ObjectId[];
  showPhone: boolean;
  scanCount: number;
  lastScannedAt?: Date;
  revokedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const emergencyQRSchema = new Schema<IEmergencyQR>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    token: { type: String, required: true, unique: true, index: true },
    isActive: { type: Boolean, default: true },
    displayName: { type: String, required: true, trim: true, maxlength: 100 },
    bloodGroup: { type: String, trim: true, maxlength: 10 },
    medicalNotes: { type: String, trim: true, maxlength: 300 },
    emergencyInstructions: { type: String, trim: true, maxlength: 400 },
    selectedContactIds: [{ type: Schema.Types.ObjectId, ref: 'TrustedContact' }],
    showPhone: { type: Boolean, default: false },
    scanCount: { type: Number, default: 0 },
    lastScannedAt: { type: Date },
    revokedAt: { type: Date },
  },
  { timestamps: true }
);

export const EmergencyQR = mongoose.model<IEmergencyQR>('EmergencyQR', emergencyQRSchema);
