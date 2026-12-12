import { Prisma } from '@prisma/client';
import { AppError } from '../lib/errors';
import { prisma } from '../lib/prisma';

type Tx = Prisma.TransactionClient;

// SQLite handles one writer at a time, so give queued transactions room to wait
const TX_OPTIONS = { maxWait: 10_000, timeout: 10_000 };

// The conditional update below matched nothing; work out which rule was broken
async function explainBookingFailure(tx: Tx, eventId: string, now: Date) {
  const event = await tx.event.findUnique({ where: { id: eventId } });
  if (!event || event.isDeleted) return new AppError(404, 'Event not found');
  if (event.dateTime <= now) {
    return new AppError(400, 'This event has already started and can no longer be booked');
  }
  if (event.availableSeats === 0) return new AppError(400, 'This event is sold out');
  return new AppError(400, `Only ${event.availableSeats} seats are available`);
}

export function bookTickets(userId: string, eventId: string, tickets: number) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();

    // One statement checks the event, the start time AND the seats, then takes them.
    // Two simultaneous requests cannot both pass, so tickets can never be oversold.
    const { count } = await tx.event.updateMany({
      where: {
        id: eventId,
        isDeleted: false,
        dateTime: { gt: now },
        availableSeats: { gte: tickets },
      },
      data: { availableSeats: { decrement: tickets } },
    });
    if (count === 0) throw await explainBookingFailure(tx, eventId, now);

    // Same transaction: if creating the booking fails, the seat decrement rolls back too
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    return tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        ticketPriceAtBookingMinor: event.ticketPriceMinor, // price snapshot
        totalPriceMinor: event.ticketPriceMinor * tickets,
        currencyCode: event.currencyCode,
      },
      include: { event: true },
    });
  }, TX_OPTIONS);
}

export function getMyBookings(userId: string) {
  return prisma.booking.findMany({
    where: { userId },
    include: { event: true }, // included even if the event was soft-deleted later
    orderBy: { bookedAt: 'desc' },
  });
}

async function explainCancelFailure(tx: Tx, userId: string, bookingId: string) {
  const booking = await tx.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return new AppError(404, 'Booking not found');
  if (booking.userId !== userId) return new AppError(403, 'You can only cancel your own bookings');
  if (booking.status === 'CANCELLED') return new AppError(409, 'This booking is already cancelled');
  return new AppError(400, 'Bookings cannot be cancelled after the event has started');
}

export function cancelBooking(userId: string, bookingId: string) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();

    // One statement checks owner, status AND event start time, then flips the status.
    // A second cancel (even a simultaneous one) matches zero rows.
    const { count } = await tx.booking.updateMany({
      where: { id: bookingId, userId, status: 'CONFIRMED', event: { dateTime: { gt: now } } },
      data: { status: 'CANCELLED', cancelledAt: now },
    });
    if (count === 0) throw await explainCancelFailure(tx, userId, bookingId);

    // Give the tickets back, in the same transaction as the status change
    const booking = await tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
    const event = await tx.event.update({
      where: { id: booking.eventId },
      data: { availableSeats: { increment: booking.tickets } },
    });
    return { ...booking, event };
  }, TX_OPTIONS);
}