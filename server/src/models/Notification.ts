import mongoose, { type InferSchemaType, Schema } from 'mongoose';

export const NOTIFICATION_TYPES = [
  'issue_created',
  'issue_assigned',
  'status_updated',
  'comment_added',
  'system',
] as const;

const notificationSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    type: {
      type: String,
      enum: {
        values: NOTIFICATION_TYPES,
        message: 'Invalid notification type',
      },
      required: [true, 'Notification type is required'],
    },
    subject: {
      type: String,
      required: [true, 'Notification subject is required'],
      trim: true,
      maxlength: [200, 'Subject cannot exceed 200 characters'],
    },
    body: {
      type: String,
      required: [true, 'Notification body is required'],
      trim: true,
      maxlength: [2000, 'Body cannot exceed 2000 characters'],
    },
    issueId: {
      type: Schema.Types.ObjectId,
      ref: 'Issue',
      default: null,
    },
    eventKey: {
      type: String,
      trim: true,
      maxlength: [160, 'Event key cannot exceed 160 characters'],
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index(
  { userId: 1, eventKey: 1 },
  {
    unique: true,
    partialFilterExpression: { eventKey: { $type: 'string' } },
  },
);

export type NotificationDocument = InferSchemaType<typeof notificationSchema>;
export const Notification = mongoose.model('Notification', notificationSchema);
