import mongoose, { type InferSchemaType, Schema } from 'mongoose';

export const ISSUE_CATEGORIES = [
  'roads',
  'water',
  'electricity',
  'sanitation',
  'public_safety',
  'parks',
  'other',
] as const;

export const ISSUE_STATUSES = [
  'open',
  'in_progress',
  'resolved',
  'closed',
  'rejected',
] as const;

export const ISSUE_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;

const locationSchema = new Schema(
  {
    address: {
      type: String,
      required: [true, 'Location address is required'],
      trim: true,
      maxlength: [250, 'Address cannot exceed 250 characters'],
    },
    ward: {
      type: String,
      trim: true,
      maxlength: [100, 'Ward cannot exceed 100 characters'],
    },
    latitude: {
      type: Number,
      min: [-90, 'Latitude must be between -90 and 90'],
      max: [90, 'Latitude must be between -90 and 90'],
    },
    longitude: {
      type: Number,
      min: [-180, 'Longitude must be between -180 and 180'],
      max: [180, 'Longitude must be between -180 and 180'],
    },
  },
  { _id: false },
);

const issueSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'Issue title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    category: {
      type: String,
      enum: {
        values: ISSUE_CATEGORIES,
        message: 'Invalid issue category',
      },
      required: [true, 'Category is required'],
    },
    images: {
      type: [String],
      default: [],
      validate: {
        validator: (items: string[]) => items.length <= 5,
        message: 'An issue can have at most 5 images',
      },
    },
    location: {
      type: locationSchema,
      required: [true, 'Location is required'],
    },
    status: {
      type: String,
      enum: {
        values: ISSUE_STATUSES,
        message: 'Invalid issue status',
      },
      default: 'open',
      required: true,
    },
    priority: {
      type: String,
      enum: {
        values: ISSUE_PRIORITIES,
        message: 'Invalid issue priority',
      },
      default: 'medium',
      required: true,
    },
    creatorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator is required'],
    },
    assigneeId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    voteCount: {
      type: Number,
      min: [0, 'Vote count cannot be negative'],
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

issueSchema.index({ status: 1, priority: 1, createdAt: -1 });
issueSchema.index({ creatorId: 1, createdAt: -1 });
issueSchema.index({ assigneeId: 1, status: 1 });
issueSchema.index({ departmentId: 1, status: 1 });
issueSchema.index({ category: 1 });

export type IssueDocument = InferSchemaType<typeof issueSchema>;
export const Issue = mongoose.model('Issue', issueSchema);
