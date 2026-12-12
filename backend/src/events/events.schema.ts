import { z } from 'zod';

export const CATEGORIES = ['concert', 'theatre', 'conference', 'sports', 'exhibition'] as const;

const dateString = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Enter a valid date and time');

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
// "2026-12-31" used as an end date should include the whole day
const toEndOfRange = (value: string) =>
  new Date(DATE_ONLY.test(value) ? `${value}T23:59:59.999Z` : value);

const eventFields = {
  eventCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,30}$/, 'Event code must be 3-30 characters: letters, numbers or hyphens'),
  name: z.string().trim().min(3, 'Name must be at least 3 characters').max(120),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
  venue: z.string().trim().min(3, 'Venue must be at least 3 characters').max(150),
  category: z.enum(CATEGORIES),
  dateTime: dateString.transform((value) => new Date(value)),
  // Prices are whole paise, e.g. 150000 = Rs 1,500.00
  ticketPriceMinor: z.number().int('Price must be a whole number of paise').min(0, 'Price cannot be negative'),
  totalSeats: z.number().int('Seats must be a whole number').min(1, 'At least 1 seat is required'),
  imageUrl: z.string().trim().url('Image URL must be a valid URL').nullish(),
};

export const createEventSchema = z.object(eventFields);

// Every field optional on update, but at least one must be sent
export const updateEventSchema = z
  .object(eventFields)
  .partial()
  .refine((fields) => Object.keys(fields).length > 0, 'Provide at least one field to update');

export const addSeatsSchema = z.object({
  seats: z.number().int('Seats must be a whole number').min(1, 'Seats must be at least 1'),
});

const searchFields = z.object({
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.enum(CATEGORIES).optional(),
  startDate: dateString.transform((value) => new Date(value)).optional(),
  endDate: dateString.transform(toEndOfRange).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  includePast: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export const searchQuerySchema = searchFields
  .refine(
    (q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice,
    { message: 'minPrice cannot be greater than maxPrice', path: ['minPrice'] },
  )
  .refine((q) => !q.startDate || !q.endDate || q.startDate <= q.endDate, {
    message: 'startDate cannot be after endDate',
    path: ['startDate'],
  });

// The plain list endpoint only understands includePast
export const listQuerySchema = searchFields.pick({ includePast: true });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchFilters = z.infer<typeof searchQuerySchema>;