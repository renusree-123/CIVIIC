import mongoose from 'mongoose';
import { env } from './env.js';

export type DatabaseStatus = 'connected' | 'disconnected';

let pendingConnection: Promise<typeof mongoose> | null = null;

/**
 * Connects to MongoDB using the provided URI or the validated MONGODB_URI env var.
 * Reuses an active or in-flight Mongoose connection for serverless environments.
 * Never logs connection strings or credentials.
 */
export async function connectDatabase(uri?: string): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (pendingConnection) {
    return pendingConnection;
  }

  const targetUri = uri ?? env.MONGODB_URI;

  mongoose.set('strictQuery', true);

  pendingConnection = mongoose.connect(targetUri).then((connection) => {
    console.log('Connected to MongoDB');
    return connection;
  });

  try {
    return await pendingConnection;
  } finally {
    pendingConnection = null;
  }
}

/**
 * Gracefully closes the active MongoDB connection if open.
 */
export async function disconnectDatabase(): Promise<void> {
  pendingConnection = null;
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
