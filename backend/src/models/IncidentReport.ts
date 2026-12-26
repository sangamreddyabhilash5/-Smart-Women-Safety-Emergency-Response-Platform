import mongoose, { Document, Schema, Types } from 'mongoose';

export type ReportCategory =
  | 'poor_lighting'
  | 'harassment'
  | 'suspicious_activity'
  | 'unsafe_transit'
  | 'isolated_area'
  | 'other';

export type ReportStatus = 'pending' | 'under_review' | 'verified' | 'rejected' | 'resolved';

export interface IIncidentReport extends Document {
  userId: Types.ObjectId;
  title: string;
  description: string;
  category: ReportCategory;
  severity: 'low' | 'medium' | 'high';
  location: {
    latitude: number;
    longitude: number;
    areaLabel?: string;
  };
  imageFilename?: string;
  isAnonymousPublic: boolean;
  isVerifiedCommunity: boolean;
  status: ReportStatus;
  moderatorNotes?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const incidentReportSchema = new Schema<IIncidentReport>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 4, maxlength: 120 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 1500 },
    category: {
      type: String,
      enum: [
        'poor_lighting',
        'harassment',
        'suspicious_activity',
        'unsafe_transit',
        'isolated_area',
        'other',
      ],
      required: true,
      index: true,
    },
    severity: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    location: {
      latitude: { type: Number, required: true, min: -90, max: 90 },
      longitude: { type: Number, required: true, min: -180, max: 180 },
      areaLabel: { type: String, trim: true, maxlength: 200 },
    },
    imageFilename: { type: String },
    isAnonymousPublic: { type: Boolean, default: true },
    isVerifiedCommunity: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['pending', 'under_review', 'verified', 'rejected', 'resolved'],
      default: 'pending',
      index: true,
    },
    moderatorNotes: { type: String, maxlength: 500 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

export const IncidentReport = mongoose.model<IIncidentReport>(
  'IncidentReport',
  incidentReportSchema
);
