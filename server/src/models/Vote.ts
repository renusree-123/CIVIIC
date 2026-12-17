import mongoose, { type InferSchemaType, Schema } from 'mongoose';

const voteSchema = new Schema(
  {
    issueId: {
      type: Schema.Types.ObjectId,
      ref: 'Issue',
      required: [true, 'Issue ID is required'],
    },
    voterId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Voter ID is required'],
    },
  },
  {
    timestamps: true,
  },
);

// Enforce one vote per citizen per issue
voteSchema.index({ issueId: 1, voterId: 1 }, { unique: true });

export type VoteDocument = InferSchemaType<typeof voteSchema>;
export const Vote = mongoose.model('Vote', voteSchema);
