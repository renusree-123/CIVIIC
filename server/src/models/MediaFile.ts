import mongoose, { type InferSchemaType, Schema } from 'mongoose';

const mediaFileSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
    data: {
      type: Buffer,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

export type MediaFileDocument = InferSchemaType<typeof mediaFileSchema>;
export const MediaFile = mongoose.model('MediaFile', mediaFileSchema);
