import { Button, Card, Container, Flex, Heading, Text } from "@radix-ui/themes";
import { Inbox, RefreshCw, ScrollText } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { LogoutButton } from "@/components/logout-button";
import { getCurrentUser } from "@/lib/auth/current-user";

const FEATURES = [
  {
    title: "Order mailboxes",
    text: "Choose a domain, Google or Microsoft, and up to 50 mailboxes.",
    Icon: Inbox,
  },
  {
    title: "Automatic provisioning",
    text: "A background worker creates them. Failed orders can be retried.",
    Icon: RefreshCw,
  },
  {
    title: "Full history",
    text: "Every status change is saved to the order's audit log.",
    Icon: ScrollText,
  },
] as const;

export default function Home() {
  return (
    <Container size="3" px="5" py="9">
      <Flex direction="column" align="center" gap="7">
        <Flex direction="column" align="center" gap="3">
          <Heading as="h1" size="8" align="center">
            Mailbox Order Manager
          </Heading>
          <Text size="4" color="gray" align="center">
            Order pre-warmed Google and Microsoft mailboxes and follow their
            progress.
          </Text>
        </Flex>

        <Suspense fallback={<Button size="3" disabled loading />}>
          <HomeActions />
        </Suspense>

        <ul className="grid w-full gap-4 md:grid-cols-3">
          {FEATURES.map(({ title, text, Icon }) => (
            <li key={title}>
              <Card size="3" className="h-full">
                <Flex direction="column" gap="2">
                  <Icon className="h-5 w-5 text-blue-600" aria-hidden="true" />
                  <Heading as="h2" size="3">
                    {title}
                  </Heading>
                  <Text size="2" color="gray">
                    {text}
                  </Text>
                </Flex>
              </Card>
            </li>
          ))}
        </ul>
      </Flex>
    </Container>
  );
}

/** Sign in for visitors, or the way back in for a signed-in user. */
async function HomeActions() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <Button asChild size="3">
        <Link href="/login">Sign in</Link>
      </Button>
    );
  }

  return (
    <Flex gap="3" align="start">
      <Button asChild>
        <Link href={user.role === "ADMIN" ? "/admin" : "/orders"}>
          {user.role === "ADMIN" ? "Open admin" : "Open my orders"}
        </Link>
      </Button>
      <LogoutButton />
    </Flex>
  );
}
