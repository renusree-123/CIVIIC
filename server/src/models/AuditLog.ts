import mongoose, { type InferSchemaType, Schema } from 'mongoose';

const auditLogSchema = new Schema(
  {
    action: {
      type: String,
      required: [true, 'Audit action is required'],
      trim: true,
      maxlength: [100, 'Action cannot exceed 100 characters'],
    },
    targetType: {
      type: String,
      required: [true, 'Target type is required'],
      trim: true,
      maxlength: [50, 'Target type cannot exceed 50 characters'],
    },
    targetId: {
      type: Schema.Types.ObjectId,
      required: [true, 'Target ID is required'],
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Actor ID is required'],
    },
    changes: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  },
);

auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });

export type AuditLogDocument = InferSchemaType<typeof auditLogSchema>;
export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
