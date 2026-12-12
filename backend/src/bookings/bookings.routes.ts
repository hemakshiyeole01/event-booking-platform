import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import * as controller from './bookings.controller';
import { bookEventSchema } from './bookings.schema';

// Mounted at /api: it serves /api/events/:id/book and /api/bookings/*
export const bookingsRouter = Router();

bookingsRouter.post('/events/:id/book', authenticate, validate(bookEventSchema), controller.book);
bookingsRouter.get('/bookings/me', authenticate, controller.mine);
bookingsRouter.post('/bookings/:id/cancel', authenticate, controller.cancel);