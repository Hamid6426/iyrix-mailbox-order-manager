import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  // The limit stops very large inputs from being hashed.
  password: z.string().min(1).max(200),
});
