import { cookies } from "next/headers";

import { SESSION_COOKIE } from "@/lib/auth/session";

/** Takes the sign out form. Safe to call without a session. */
export async function POST(): Promise<Response> {
  (await cookies()).delete(SESSION_COOKIE);
  // A relative address stays correct behind a container port mapping.
  return new Response(null, { status: 303, headers: { location: "/login" } });
}
