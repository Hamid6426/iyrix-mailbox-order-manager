import type { z } from "zod";

import type { CurrentUser } from "@/lib/user";
import type { loginSchema } from "@/schemas/login.schema";
import type { ApiResponse } from "@/types/api.types";

export type LoginInput = z.output<typeof loginSchema>;

export type LoginResponse = {
  readonly user: CurrentUser;
};

export type LoginApiResponse = ApiResponse<LoginResponse>;
