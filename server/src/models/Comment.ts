import mongoose, { type InferSchemaType, Schema } from 'mongoose';

const commentSchema = new Schema(
  {
    issueId: {
      type: Schema.Types.ObjectId,
      ref: 'Issue',
      required: [true, 'Issue ID is required'],
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author ID is required'],
    },
    content: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      minlength: [1, 'Comment cannot be empty'],
      maxlength: [2000, 'Comment cannot exceed 2000 characters'],
    },
  },
  {
    timestamps: true,
  },
);

commentSchema.index({ issueId: 1, createdAt: 1 });
commentSchema.index({ authorId: 1 });

export type CommentDocument = InferSchemaType<typeof commentSchema>;
export const Comment = mongoose.model('Comment', commentSchema);
