import { z } from 'zod';

export const bookEventSchema = z.object({
  tickets: z
    .number()
    .int('Tickets must be a whole number')
    .min(1, 'Book at least 1 ticket'),
});

export type BookEventInput = z.infer<typeof bookEventSchema>;