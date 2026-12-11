import cors from 'cors';
import express from 'express';
import { env } from './lib/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

export const app = express();

app.use(cors({ origin: env.frontendUrl }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Feature routers (auth, events, bookings) are mounted here in later phases

app.use(notFoundHandler);
app.use(errorHandler);