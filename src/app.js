import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import env from './config/env.js';
import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const app = express();

// Trust first proxy (Vercel / reverse proxies) for accurate rate-limit IPs
app.set('trust proxy', 1);

app.use(helmet());

const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser clients (React Native, curl, Postman) without Origin header
    if (!origin) {
      return callback(null, true);
    }

    if (env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
      return callback(null, true);
    }

    if (
      env.nodeEnv !== 'production' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    ) {
      return callback(null, true);
    }

    const err = new Error(`Origin ${origin} is not allowed by CORS`);
    err.statusCode = 403;
    return callback(err);
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '100kb' }));

app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    name: 'Multiple Payment Information Management System API',
    status: 'ok',
  });
});

app.get('/api/health', async (_req, res, next) => {
  try {
    await connectDB();
    return res.status(200).json({
      success: true,
      status: 'healthy',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return next(err);
  }
});

// Ensure cached DB connection before API routes (for serverless cold starts)
app.use('/api', async (_req, _res, next) => {
  try {
    await connectDB();
    return next();
  } catch (err) {
    return next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
