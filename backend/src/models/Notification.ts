import mongoose, { Document, Schema, Types } from 'mongoose';

export type NotificationType =
  | 'sos'
  | 'journey_overdue'
  | 'journey_checkin'
  | 'low_battery'
  | 'group'
  | 'report_update'
  | 'system';

export interface INotification extends Document {
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  channel: 'in-app' | 'email' | 'push';
  deliveryStatus: 'delivered' | 'sent' | 'failed' | 'not-configured';
  failureReason?: string;
  metadata?: Record<string, unknown>;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['sos', 'journey_overdue', 'journey_checkin', 'low_battery', 'group', 'report_update', 'system'],
      required: true,
      index: true,
    },
    title: { type: String, required: true, maxlength: 140 },
    body: { type: String, required: true, maxlength: 1000 },
    channel: { type: String, enum: ['in-app', 'email', 'push'], default: 'in-app' },
    deliveryStatus: {
      type: String,
      enum: ['delivered', 'sent', 'failed', 'not-configured'],
      default: 'delivered',
    },
    failureReason: { type: String },
    metadata: { type: Schema.Types.Mixed },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
