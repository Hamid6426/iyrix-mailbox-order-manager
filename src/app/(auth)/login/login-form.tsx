"use client";

import { Button, Callout, Flex, Text, TextField } from "@radix-ui/themes";
import { AlertCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { type SubmitEvent, useState } from "react";

import type { ErrorBody } from "@/lib/http/error-response";
import type { CurrentUser } from "@/lib/user";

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
    <form method="post" onSubmit={handleSubmit}>
      <Flex direction="column" gap="4">
        {error && (
          <Callout.Root color="red" role="alert" size="1">
            <Callout.Icon>
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            </Callout.Icon>
            <Callout.Text>{error.message}</Callout.Text>
          </Callout.Root>
        )}

        <Flex direction="column" gap="1" asChild>
          <label>
            <Text size="2" weight="medium">
              Email
            </Text>
            <TextField.Root
              type="email"
              name="email"
              autoComplete="username"
              required
              aria-invalid={Boolean(emailError)}
            />
            {emailError && (
              <Text size="2" color="red">
                {emailError}
              </Text>
            )}
          </label>
        </Flex>

        <Flex direction="column" gap="1" asChild>
          <label>
            <Text size="2" weight="medium">
              Password
            </Text>
            <TextField.Root
              type="password"
              name="password"
              autoComplete="current-password"
              required
              maxLength={200}
              aria-invalid={Boolean(passwordError)}
            />
            {passwordError && (
              <Text size="2" color="red">
                {passwordError}
              </Text>
            )}
          </label>
        </Flex>

        <Button type="submit" disabled={pending} size="3" className="w-full">
          {pending ? "Signing in..." : "Sign in"}
        </Button>
      </Flex>
    </form>
  );
}
