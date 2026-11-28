import { createDomainError, type DomainError } from "@/lib/errors";

export const ORDER_STATUSES = [
  "PENDING",
  "PROVISIONING",
  "ACTIVE",
  "FAILED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Who is asking for the change. */
export type Actor = "WORKER" | "ADMIN" | "CUSTOMER";

type Transitions = {
  readonly [From in OrderStatus]: {
    readonly [To in OrderStatus]?: readonly Actor[];
  };
};

/** Every allowed transition and who may do it. Anything else is rejected. */
const TRANSITIONS: Transitions = {
  PENDING: { PROVISIONING: ["WORKER"] },
  PROVISIONING: { ACTIVE: ["WORKER"], FAILED: ["WORKER"] },
  ACTIVE: {},
  FAILED: { PENDING: ["ADMIN"] },
};

export type InvalidTransitionError = DomainError & {
  readonly from: OrderStatus;
  readonly to: OrderStatus;
  readonly actor: Actor;
};

export function invalidTransitionError(
  from: OrderStatus,
  to: OrderStatus,
  actor: Actor,
): InvalidTransitionError {
  return Object.assign(
    createDomainError(
      "INVALID_TRANSITION",
      "InvalidTransitionError",
      `${actor} cannot move an order from ${from} to ${to}.`,
    ),
    { from, to, actor },
  );
}

export function canTransition(
  from: OrderStatus,
  to: OrderStatus,
  actor: Actor,
): boolean {
  return TRANSITIONS[from][to]?.includes(actor) ?? false;
}

export function assertTransition(
  from: OrderStatus,
  to: OrderStatus,
  actor: Actor,
): void {
  if (!canTransition(from, to, actor)) {
    throw invalidTransitionError(from, to, actor);
  }
}
