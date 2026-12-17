import mongoose, { type InferSchemaType, Schema } from 'mongoose';

const refreshSessionSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    tokenHash: {
      type: String,
      required: [true, 'Token hash is required'],
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiration timestamp is required'],
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

refreshSessionSchema.index({ userId: 1, revokedAt: 1 });
// Automatically remove expired refresh session documents
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type RefreshSessionDocument = InferSchemaType<
  typeof refreshSessionSchema
>;
export const RefreshSession = mongoose.model(
  'RefreshSession',
  refreshSessionSchema,
);
