import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IEvidence extends Document {
  userId: Types.ObjectId;
  incidentId?: Types.ObjectId;
  title: string;
  description: string;
  originalName: string;
  storedFilename: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
  capturedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const evidenceSchema = new Schema<IEvidence>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    incidentId: { type: Schema.Types.ObjectId, ref: 'EmergencyIncident', index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    originalName: { type: String, required: true },
    storedFilename: { type: String, required: true, unique: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256Hash: { type: String, required: true },
    capturedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Evidence = mongoose.model<IEvidence>('Evidence', evidenceSchema);
