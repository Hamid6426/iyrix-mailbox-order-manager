import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth/current-user";

export default function Home() {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <HomeRedirect />
    </Suspense>
  );
}

/** Sends each visitor to the start page for their role. */
async function HomeRedirect(): Promise<never> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  redirect(user.role === "ADMIN" ? "/admin" : "/orders");
}
