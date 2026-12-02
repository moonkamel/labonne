import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import stampRoutes from './routes/stamps';
import boosterRoutes from './routes/boosters';
import collectionRoutes from './routes/collection';
import duelRoutes from './routes/duels';
import marketRoutes from './routes/market';
import { errorHandler } from './lib/http';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api', stampRoutes);
  app.use('/api', boosterRoutes);
  app.use('/api', collectionRoutes);
  app.use('/api', duelRoutes);
  app.use('/api', marketRoutes);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Route inconnue' }));
  app.use(errorHandler);
  return app;
}
