import { z } from 'zod';

const isoDateTimeSchema = z
  .string()
  .trim()
  .refine(
    (val) => /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(val) && !Number.isNaN(Date.parse(val)),
    'Must be a valid ISO-8601 UTC datetime with timezone offset',
  )
  .transform((val) => new Date(val));

const optionalTrimmedString = z
  .string()
  .trim()
  .transform((val) => (val.length === 0 ? undefined : val))
  .optional();

const optionalNonNegIntQuery = z
  .string()
  .trim()
  .refine((val) => /^\d+$/.test(val), 'Must be a non-negative integer')
  .transform((val) => Number(val))
  .optional();

export const createEventSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(1, 'eventCode is required')
    .max(64, 'eventCode is too long')
    .transform((val) => val.toUpperCase()),
  name: z.string().trim().min(1, 'name is required').max(200),
  venue: z.string().trim().min(1, 'venue is required').max(200),
  category: z.string().trim().min(1, 'category is required').max(64),
  startsAt: isoDateTimeSchema,
  pricePaise: z.number().int().min(0, 'pricePaise must be >= 0'),
  seatsAvailable: z.number().int().min(1, 'seatsAvailable must be >= 1'),
});

export const updateEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(1, 'eventCode cannot be empty')
      .max(64)
      .transform((val) => val.toUpperCase())
      .optional(),
    name: z.string().trim().min(1).max(200).optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    category: z.string().trim().min(1).max(64).optional(),
    startsAt: isoDateTimeSchema.optional(),
    pricePaise: z.number().int().min(0).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field is required',
  });

export const addSeatsSchema = z.object({
  seats: z.number().int().min(1, 'seats must be a positive integer'),
});

export const searchEventsQuerySchema = z
  .object({
    name: optionalTrimmedString,
    venue: optionalTrimmedString,
    category: optionalTrimmedString,
    from: isoDateTimeSchema.optional(),
    to: isoDateTimeSchema.optional(),
    minPrice: optionalNonNegIntQuery,
    maxPrice: optionalNonNegIntQuery,
  })
  .refine((data) => !(data.from && data.to && data.from > data.to), {
    message: 'from must not be after to',
    path: ['from'],
  })
  .refine(
    (data) =>
      !(data.minPrice !== undefined && data.maxPrice !== undefined && data.minPrice > data.maxPrice),
    {
      message: 'minPrice must not exceed maxPrice',
      path: ['minPrice'],
    },
  );
