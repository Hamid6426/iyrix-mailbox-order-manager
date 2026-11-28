import { describe, expect, it } from "vitest";

import {
  type Actor,
  assertTransition,
  canTransition,
  ORDER_STATUSES,
} from "@/lib/order-status";

const ACTORS: readonly Actor[] = ["WORKER", "ADMIN", "CUSTOMER"];

// Written out by hand so the test does not copy the table it checks.
const ALLOWED = [
  "WORKER: PENDING -> PROVISIONING",
  "WORKER: PROVISIONING -> ACTIVE",
  "WORKER: PROVISIONING -> FAILED",
  "ADMIN: FAILED -> PENDING",
];

const ALL_CASES = ACTORS.flatMap((actor) =>
  ORDER_STATUSES.flatMap((from) =>
    ORDER_STATUSES.map((to) => ({
      actor,
      from,
      to,
      allowed: ALLOWED.includes(`${actor}: ${from} -> ${to}`),
    })),
  ),
);

describe("order state machine", () => {
  it("covers every actor, from and to combination", () => {
    expect(ALL_CASES).toHaveLength(48);
    expect(ALL_CASES.filter((c) => c.allowed)).toHaveLength(ALLOWED.length);
  });

  it.each(ALL_CASES)(
    "$actor: $from -> $to allowed=$allowed",
    ({ actor, from, to, allowed }) => {
      expect(canTransition(from, to, actor)).toBe(allowed);

      if (allowed) {
        expect(() => assertTransition(from, to, actor)).not.toThrow();
      } else {
        expect(() => assertTransition(from, to, actor)).toThrow(
          expect.objectContaining({ code: "INVALID_TRANSITION" }),
        );
      }
    },
  );

  it("reports what was rejected", () => {
    expect(() => assertTransition("ACTIVE", "PENDING", "ADMIN")).toThrow(
      expect.objectContaining({
        code: "INVALID_TRANSITION",
        from: "ACTIVE",
        to: "PENDING",
        actor: "ADMIN",
        message: "ADMIN cannot move an order from ACTIVE to PENDING.",
      }),
    );
  });
});
