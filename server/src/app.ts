import express from 'express';
import compression from 'compression';
import cors from 'cors';
import authRoutes from './routes/auth';
import stampRoutes from './routes/stamps';
import boosterRoutes from './routes/boosters';
import collectionRoutes from './routes/collection';
import marketRoutes from './routes/market';
import exchangeRoutes from './routes/exchange';
import { errorHandler } from './lib/http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const IMAGES_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'stamps');

export function createApp() {
  const app = express();
  app.use(compression());
  app.use(cors());
  app.use(express.json());
  app.use('/api/images', express.static(IMAGES_DIR, { maxAge: '7d', fallthrough: false }));
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api', stampRoutes);
  app.use('/api', boosterRoutes);
  app.use('/api', collectionRoutes);
  app.use('/api', marketRoutes);
  app.use('/api', exchangeRoutes);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Route inconnue' }));
  app.use(errorHandler);
  return app;
}
