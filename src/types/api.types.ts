import type { z } from "zod";

import type {
  apiErrorBodySchema,
  paginationMetaSchema,
} from "@/schemas/api.schema";

export type ApiErrorBody = z.infer<typeof apiErrorBodySchema>;

export type ErrorBody = ApiErrorBody;

export type PaginationMeta = z.infer<typeof paginationMetaSchema>;

export type ApiRequest<
  TBody = unknown,
  TQuery = unknown,
  TParams = Record<string, string>,
> = {
  readonly body: TBody;
  readonly query: TQuery;
  readonly params: TParams;
};

export type ApiResponse<TData> = TData | ApiErrorBody;

export type PaginatedResponse<
  TItem,
  TKey extends string = "items",
> = PaginationMeta & {
  readonly [K in TKey]: readonly TItem[];
};
