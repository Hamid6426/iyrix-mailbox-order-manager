import { Button } from "@radix-ui/themes";
import { LogOut } from "lucide-react";

/**
 * A plain form post, so the browser loads the next page from scratch and drops
 * every page Next.js kept for this user.
 */
export function LogoutButton() {
  return (
    <form method="post" action="/api/auth/logout">
      <Button type="submit" variant="soft" color="gray">
        <LogOut className="h-4 w-4" aria-hidden="true" />
        Sign out
      </Button>
    </form>
  );
}
