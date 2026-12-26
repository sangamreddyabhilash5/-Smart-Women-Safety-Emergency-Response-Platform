import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISafetyGroup extends Document {
  name: string;
  description: string;
  createdBy: Types.ObjectId;
  inviteCode: string;
  isActive: boolean;
  permissions: {
    allowMemberLocationSharing: boolean;
    allowMemberSOSAlerts: boolean;
    requireAdminApproval: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const safetyGroupSchema = new Schema<ISafetyGroup>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    inviteCode: { type: String, required: true, unique: true, uppercase: true, index: true },
    isActive: { type: Boolean, default: true },
    permissions: {
      allowMemberLocationSharing: { type: Boolean, default: true },
      allowMemberSOSAlerts: { type: Boolean, default: true },
      requireAdminApproval: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

export const SafetyGroup = mongoose.model<ISafetyGroup>('SafetyGroup', safetyGroupSchema);
