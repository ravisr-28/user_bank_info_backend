import mongoose from 'mongoose';
import env from './env.js';

// Cache connection across serverless invocations (Vercel)
const globalCache = globalThis.__mongooseCache || { conn: null, promise: null };
globalThis.__mongooseCache = globalCache;

/**
 * Establish or reuse a cached MongoDB connection.
 */
export async function connectDB(uri = env.mongodbUri) {
  if (mongoose.connection.readyState === 1) {
    globalCache.conn = mongoose.connection;
    return globalCache.conn;
  }

  if (globalCache.conn) {
    return globalCache.conn;
  }

  if (!uri) {
    const err = new Error('MONGODB_URI environment variable is not configured');
    err.statusCode = 500;
    throw err;
  }

  if (!globalCache.promise) {
    globalCache.promise = mongoose
      .connect(uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
      })
      .then((mongooseInstance) => mongooseInstance.connection)
      .catch((err) => {
        globalCache.promise = null;
        throw err;
      });
  }

  globalCache.conn = await globalCache.promise;
  return globalCache.conn;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  globalCache.conn = null;
  globalCache.promise = null;
}
