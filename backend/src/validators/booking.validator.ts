import { z } from 'zod';
import { MAX_SEATS } from '../config/limits';

export const bookTicketsSchema = z.object({
  tickets: z
    .number()
    .int('tickets must be an integer')
    .min(1, 'tickets must be at least 1')
    .max(MAX_SEATS, `tickets must be <= ${MAX_SEATS}`),
});
