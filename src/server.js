import env from './config/env.js';
import { connectDB } from './config/db.js';
import app from './app.js';

async function startServer() {
  try {
    await connectDB();
    app.listen(env.port, () => {
      console.log(`Backend API listening on http://localhost:${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
