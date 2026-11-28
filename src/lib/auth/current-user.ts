import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { readSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { forbiddenError, unauthenticatedError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/user";

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return readSessionToken(token);
});

/**
 * For pages and Server Actions. Redirects anyone who is not an admin. Call it
 * before any database query, and never inside try/catch.
 */
export async function requireAdminPage(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "ADMIN") {
    redirect("/");
  }
  return user;
}

/**
 * For customer pages and Server Actions. Same rules as requireAdminPage:
 * call it before any query, never inside try/catch.
 */
export async function requireCustomerPage(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "CUSTOMER") {
    redirect("/admin");
  }
  return user;
}

/**
 * For route handlers.
 *
 * @throws DomainError (UNAUTHENTICATED) when not signed in.
 * @throws DomainError (FORBIDDEN) when signed in but not an admin.
 */
export async function requireAdminApi(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw unauthenticatedError();
  }
  if (user.role !== "ADMIN") {
    throw forbiddenError("Only admins can do this.");
  }
  return user;
}
