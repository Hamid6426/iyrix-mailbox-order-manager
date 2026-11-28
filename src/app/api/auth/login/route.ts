import { cookies } from "next/headers";

import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_SECONDS,
} from "@/auth/session";
import { getDb } from "@/db";
import { toErrorResponse } from "@/http/error-response";
import { authenticate } from "@/services/auth-service";

export async function POST(request: Request): Promise<Response> {
  try {
    // A body that is not JSON fails validation like any other bad input.
    const body: unknown = await request.json().catch(() => undefined);
    const user = await authenticate(getDb(), body);

    (await cookies()).set(SESSION_COOKIE, await createSessionToken(user), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_SECONDS,
    });

    return Response.json({ user });
  } catch (error) {
    return toErrorResponse(error);
  }
}
