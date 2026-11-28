import { z } from "zod";

export const API_ERROR_CODES = [
  "FORBIDDEN",
  "IDEMPOTENCY_CONFLICT",
  "INVALID_CREDENTIALS",
  "INVALID_TRANSITION",
  "NOT_FOUND",
  "TOO_MANY_ATTEMPTS",
  "UNAUTHENTICATED",
  "VALIDATION_ERROR",
  "INTERNAL_ERROR",
] as const;

export const apiErrorBodySchema = z.object({
  error: z.object({
    code: z.enum(API_ERROR_CODES),
    message: z.string(),
    fields: z.record(z.string(), z.array(z.string()).optional()).optional(),
  }),
});

export const paginationMetaSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().min(0),
  pageCount: z.number().int().min(1),
});

export function createPaginatedResponseSchema<T extends z.ZodType>(
  itemSchema: T,
) {
  return paginationMetaSchema.extend({
    items: z.array(itemSchema),
  });
}
