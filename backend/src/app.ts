import cors from 'cors';
import express from 'express';
import { authRouter } from './auth/auth.routes';
import { env } from './lib/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { eventsRouter } from './events/events.routes';

export const app = express();

app.use(cors({ origin: env.frontendUrl }));
app.use(express.json());
app.use('/api/auth', authRouter);
app.use('/api/events', eventsRouter);
// bookings router is mounted here in Phase 4

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
// events and bookings routers are mounted here in Phases 3 and 4

app.use(notFoundHandler);
app.use(errorHandler);