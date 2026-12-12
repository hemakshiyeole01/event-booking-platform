import { Request, Response } from 'express';
import * as bookingsService from './bookings.service';

const idParam = (req: Request) => String(req.params.id);

export async function book(req: Request, res: Response) {
  const booking = await bookingsService.bookTickets(req.user!.id, idParam(req), req.body.tickets);
  res.status(201).json(booking);
}

export async function mine(req: Request, res: Response) {
  res.json(await bookingsService.getMyBookings(req.user!.id));
}

export async function cancel(req: Request, res: Response) {
  res.json(await bookingsService.cancelBooking(req.user!.id, idParam(req)));
}