import mongoose, { type InferSchemaType, Schema } from 'mongoose';

const departmentSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Department name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Department name must be at least 2 characters'],
      maxlength: [100, 'Department name cannot exceed 100 characters'],
    },
    code: {
      type: String,
      required: [true, 'Department code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: [20, 'Department code cannot exceed 20 characters'],
    },
    description: {
      type: String,
      required: [true, 'Department description is required'],
      trim: true,
      maxlength: [500, 'Department description cannot exceed 500 characters'],
    },
    contactEmail: {
      type: String,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid contact email'],
    },
    contactPhone: {
      type: String,
      trim: true,
      maxlength: [20, 'Contact phone cannot exceed 20 characters'],
    },
    slaHours: {
      type: Number,
      min: [1, 'SLA hours must be at least 1'],
      default: 72,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

departmentSchema.index({ isActive: 1 });

export type DepartmentDocument = InferSchemaType<typeof departmentSchema>;
export const Department = mongoose.model('Department', departmentSchema);
