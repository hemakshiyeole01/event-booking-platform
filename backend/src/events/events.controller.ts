import { Request, Response } from 'express';
import { listQuerySchema, searchQuerySchema } from './events.schema';
import * as eventsService from './events.service';

const isAdmin = (req: Request) => req.user?.role === 'ADMIN';
const idParam = (req: Request) => String(req.params.id);

// Controllers only translate HTTP <-> service calls; the rules live in the service

export async function list(req: Request, res: Response) {
  const filters = listQuerySchema.parse(req.query);
  res.json(await eventsService.searchEvents(filters, isAdmin(req)));
}

export async function search(req: Request, res: Response) {
  const filters = searchQuerySchema.parse(req.query);
  res.json(await eventsService.searchEvents(filters, isAdmin(req)));
}

export async function stats(_req: Request, res: Response) {
  res.json(await eventsService.getStats());
}

export async function getOne(req: Request, res: Response) {
  res.json(await eventsService.getEvent(idParam(req)));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await eventsService.createEvent(req.body));
}

export async function update(req: Request, res: Response) {
  res.json(await eventsService.updateEvent(idParam(req), req.body));
}

export async function remove(req: Request, res: Response) {
  await eventsService.deleteEvent(idParam(req));
  res.status(204).send();
}

export async function addSeats(req: Request, res: Response) {
  res.json(await eventsService.addSeats(idParam(req), req.body.seats));
}