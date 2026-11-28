"use client";

import { useRouter } from "next/navigation";
import { type SubmitEvent, useState } from "react";

import type { CurrentUser } from "@/lib/user";
import type { ErrorBody } from "@/lib/http/error-response";

const inputClass =
  "w-full rounded-md border border-foreground/20 bg-transparent px-3 py-2 aria-invalid:border-red-500";

export function LoginForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorBody["error"]>();

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError(undefined);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (!response.ok) {
        const body = (await response.json()) as ErrorBody;
        setError(body.error);
        return;
      }
      const { user } = (await response.json()) as { user: CurrentUser };
      // Next.js keeps hidden pages alive, so clear the password.
      form.reset();
      router.push(user.role === "ADMIN" ? "/admin" : "/orders");
      router.refresh();
    } catch {
      setError({
        code: "INTERNAL_ERROR",
        message: "Could not sign in. Check your connection and try again.",
      });
    } finally {
      setPending(false);
    }
  }

  const emailError = error?.fields?.["email"]?.[0];
  const passwordError = error?.fields?.["password"]?.[0];

  return (
    // method="post" keeps the password out of the URL if scripts have not run.
    <form method="post" onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error.message}
        </p>
      )}

      <label className="block space-y-1">
        <span className="text-sm font-medium">Email</span>
        <input
          className={inputClass}
          type="email"
          name="email"
          autoComplete="username"
          required
          aria-invalid={Boolean(emailError)}
        />
        {emailError && (
          <span className="block text-sm text-red-600 dark:text-red-400">
            {emailError}
          </span>
        )}
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Password</span>
        <input
          className={inputClass}
          type="password"
          name="password"
          autoComplete="current-password"
          required
          maxLength={200}
          aria-invalid={Boolean(passwordError)}
        />
        {passwordError && (
          <span className="block text-sm text-red-600 dark:text-red-400">
            {passwordError}
          </span>
        )}
      </label>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-foreground px-3 py-2 font-medium text-background disabled:opacity-50"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
