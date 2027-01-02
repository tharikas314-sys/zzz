import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { authenticate } from './auth.js';
import { config } from './config.js';
import { errorHandler, HttpError } from './errors.js';
import { adminRoutes } from './routes/admin.js';
import { complaintRoutes } from './routes/complaints.js';
import { publicRoutes } from './routes/public.js';
import { userRoutes } from './routes/user.js';

export function createApp() {
  const app = express();
  // Render sits one proxy in front of the server.
  if (config.production) app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: config.origins }));
  app.use(express.json({ limit: '20kb' }));

  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api', rateLimit({ windowMs: 15 * 60000, limit: 900, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests. Please wait a few minutes.' } }));

  app.use('/api/public', publicRoutes);
  // Everything below needs a signed-in, active account.
  app.use('/api', authenticate, userRoutes, complaintRoutes, adminRoutes);

  app.use(() => { throw new HttpError(404, 'Not found.'); });
  app.use(errorHandler);
  return app;
}
