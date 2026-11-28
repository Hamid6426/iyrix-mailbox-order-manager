import { Box, Card, Flex, Heading } from "@radix-ui/themes";
import type { Metadata } from "next";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <Flex align="center" justify="center" flexGrow="1" p="6">
      <Box width="100%" maxWidth="400px">
        <Card size="4">
          <Flex direction="column" gap="5">
            <Heading as="h1" size="6">
              Sign in
            </Heading>
            <LoginForm />
          </Flex>
        </Card>
      </Box>
    </Flex>
  );
}
