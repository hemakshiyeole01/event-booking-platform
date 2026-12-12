import { Prisma } from '@prisma/client';
import { AppError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { CreateEventInput, SearchFilters, UpdateEventInput } from './events.schema';

const notFound = () => new AppError(404, 'Event not found');
const duplicateCode = () => new AppError(409, 'An event with this event code already exists');

// P2002 = unique constraint violated (the event code index)
const isDuplicateError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

export async function createEvent(input: CreateEventInput) {
  try {
    return await prisma.event.create({ data: { ...input, availableSeats: input.totalSeats } });
  } catch (error) {
    if (isDuplicateError(error)) throw duplicateCode();
    throw error;
  }
}

// One query builder for both the list and the search endpoints
function buildWhere(filters: SearchFilters, isAdmin: boolean): Prisma.EventWhereInput {
  const includePast = isAdmin && filters.includePast === true;
  const where: Prisma.EventWhereInput = { isDeleted: false };

  // SQLite's LIKE is already case-insensitive for plain text, so no "mode" option is needed
  if (filters.name) where.name = { contains: filters.name };
  if (filters.venue) where.venue = { contains: filters.venue };
  if (filters.category) where.category = filters.category;

  // Upcoming only, unless the caller gave an explicit start date or is an admin asking for history
  const from = filters.startDate ?? (includePast ? undefined : new Date());
  if (from || filters.endDate) where.dateTime = { gte: from, lte: filters.endDate };

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.ticketPriceMinor = { gte: filters.minPrice, lte: filters.maxPrice };
  }
  return where;
}

export function searchEvents(filters: SearchFilters, isAdmin: boolean) {
  return prisma.event.findMany({
    where: buildWhere(filters, isAdmin),
    orderBy: { dateTime: 'asc' },
  });
}

export async function getEvent(id: string) {
  const event = await prisma.event.findFirst({ where: { id, isDeleted: false } });
  if (!event) throw notFound();
  return event;
}

export async function updateEvent(id: string, input: UpdateEventInput) {
  const event = await getEvent(id);
  const { totalSeats, ...details } = input;
  const data: Prisma.EventUpdateManyMutationInput = { ...details };
  const where: Prisma.EventWhereInput = { id, isDeleted: false };
  const booked = event.totalSeats - event.availableSeats;

  if (totalSeats !== undefined) {
    // Change availability by the same amount as the total, atomically.
    // The guard keeps availableSeats >= 0, so already-booked seats can never be cut.
    const delta = totalSeats - event.totalSeats;
    data.totalSeats = totalSeats;
    data.availableSeats = { increment: delta };
    where.availableSeats = { gte: -delta };
  }

  try {
    const { count } = await prisma.event.updateMany({ where, data });
    if (count === 0) {
      throw new AppError(400, `Total seats cannot be lower than the ${booked} seats already booked`);
    }
  } catch (error) {
    if (isDuplicateError(error)) throw duplicateCode();
    throw error;
  }
  return getEvent(id);
}

// Soft delete: bookings keep pointing at a real row, so history stays intact
export async function deleteEvent(id: string) {
  const { count } = await prisma.event.updateMany({
    where: { id, isDeleted: false },
    data: { isDeleted: true },
  });
  if (count === 0) throw notFound();
}

export async function addSeats(id: string, seats: number) {
  const { count } = await prisma.event.updateMany({
    where: { id, isDeleted: false },
    data: { totalSeats: { increment: seats }, availableSeats: { increment: seats } },
  });
  if (count === 0) throw notFound();
  return getEvent(id);
}

// Dashboard numbers, always calculated from the database
export async function getStats() {
  const active = { isDeleted: false };
  const [totalEvents, upcomingEvents, seats] = await Promise.all([
    prisma.event.count({ where: active }),
    prisma.event.count({ where: { ...active, dateTime: { gte: new Date() } } }),
    prisma.event.aggregate({ where: active, _sum: { totalSeats: true, availableSeats: true } }),
  ]);
  const totalSeats = seats._sum.totalSeats ?? 0;
  const seatsAvailable = seats._sum.availableSeats ?? 0;
  return { totalEvents, upcomingEvents, totalSeats, seatsAvailable, ticketsSold: totalSeats - seatsAvailable };
}