import mongoose from 'mongoose';
import { createApp } from './app.js';
import { Service, Check, Incident } from './models/index.js';
import { startMonitor } from './services/monitor.js';

const uri = process.env.MONGODB_URI;
if (!uri) { console.error('Set MONGODB_URI in your .env file (see .env.example).'); process.exit(1); }
try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([Service.init(), Check.init(), Incident.init()]);
  const port = Number(process.env.PORT || 5000);
  const interval = Math.max(15000, Number(process.env.MONITOR_INTERVAL_MS) || 60000);
  const stop = startMonitor(interval);
  const server = createApp().listen(port, '127.0.0.1', () => console.log('CloudPulse API listening on http://localhost:' + port));
  const shutdown = () => { stop(); server.close(async () => { await mongoose.disconnect(); process.exit(0); }); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
} catch (error) { console.error('Startup failed:', error.message); process.exit(1); }
