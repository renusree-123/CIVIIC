import mongoose from 'mongoose';
import { env } from './env.js';

export type DatabaseStatus = 'connected' | 'disconnected';

/**
 * Connects to MongoDB using the provided URI or the validated MONGODB_URI env var.
 * Never logs connection strings or credentials.
 */
export async function connectDatabase(uri?: string): Promise<typeof mongoose> {
  const targetUri = uri ?? env.MONGODB_URI;

  mongoose.set('strictQuery', true);

  const connection = await mongoose.connect(targetUri);
  console.log('Connected to MongoDB');
  return connection;
}

/**
 * Gracefully closes the active MongoDB connection if open.
 */
export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

/**
 * Returns the current Mongoose connection status for health checks.
 */
export function getDatabaseStatus(): DatabaseStatus {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}
