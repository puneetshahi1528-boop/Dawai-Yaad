import dotenv from 'dotenv';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '..', '.env') });
dotenv.config();

import express, { type Express } from 'express';
import cors from 'cors';
import { initDb } from './db/index.js';

import healthRouter from './routes/health.js';
import eldersRouter from './routes/elders.js';
import medicinesRouter from './routes/medicines.js';
import dosesRouter from './routes/doses.js';
import voiceRouter from './routes/voice.js';
import alertsRouter from './routes/alerts.js';
import notificationsRouter from './routes/notifications.js';
import interactionsRouter from './routes/interactions.js';
import privacyRouter from './routes/privacy.js';
import familyRouter from './routes/family.js';
import demoRouter from './routes/demo.js';
import eventsRouter from './routes/events.js';

let appPromise: Promise<Express> | null = null;

export function getApp(): Promise<Express> {
  if (appPromise) return appPromise;

  appPromise = (async () => {
    await initDb();

    const app = express();
    app.use(cors());
    app.use(express.json({ limit: '10mb' }));

    app.use(healthRouter);
    app.use('/api', eldersRouter);
    app.use('/api', medicinesRouter);
    app.use('/api', dosesRouter);
    app.use('/api', voiceRouter);
    app.use('/api', alertsRouter);
    app.use('/api', notificationsRouter);
    app.use('/api', interactionsRouter);
    app.use('/api', privacyRouter);
    app.use('/api', familyRouter);
    app.use('/api', demoRouter);
    app.use('/api', eventsRouter);

    return app;
  })();

  return appPromise;
}
