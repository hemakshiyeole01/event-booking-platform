import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validate } from '../middleware/validate';
import * as controller from './events.controller';
import { addSeatsSchema, createEventSchema, updateEventSchema } from './events.schema';

export const eventsRouter = Router();

// Every events endpoint requires a logged-in user
eventsRouter.use(authenticate);

eventsRouter.get('/', controller.list);
// "search" and "stats" must come before "/:id" or they would be read as an id
eventsRouter.get('/search', controller.search);
eventsRouter.get('/stats', requireAdmin, controller.stats);
eventsRouter.get('/:id', controller.getOne);

eventsRouter.post('/', requireAdmin, validate(createEventSchema), controller.create);
eventsRouter.put('/:id', requireAdmin, validate(updateEventSchema), controller.update);
eventsRouter.delete('/:id', requireAdmin, controller.remove);
eventsRouter.post('/:id/add-seats', requireAdmin, validate(addSeatsSchema), controller.addSeats);