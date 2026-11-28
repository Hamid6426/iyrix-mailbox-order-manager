import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  type AttemptLimiter,
  createAttemptLimiter,
} from "@/lib/auth/attempt-limiter";

const MINUTE = 60_000;

function newLimiter(maxKeys = 100) {
  return createAttemptLimiter({ maxAttempts: 3, windowMs: MINUTE, maxKeys });
}

function takeTimes(limiter: AttemptLimiter, key: string, times: number) {
  return Array.from({ length: times }, () => limiter.take(key).allowed);
}

describe("createAttemptLimiter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("blocks after the limit", () => {
    expect(takeTimes(newLimiter(), "a", 5)).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
  });

  it("says how long to wait", () => {
    const limiter = newLimiter();
    takeTimes(limiter, "a", 3);
    vi.advanceTimersByTime(20_000);

    expect(limiter.take("a")).toEqual({
      allowed: false,
      retryAfterSeconds: 40,
    });
  });

  it("allows attempts again when the window ends", () => {
    const limiter = newLimiter();
    takeTimes(limiter, "a", 3);
    vi.advanceTimersByTime(MINUTE - 1);
    expect(limiter.take("a").allowed).toBe(false);

    vi.advanceTimersByTime(1);
    expect(limiter.take("a").allowed).toBe(true);
  });

  it("counts each key separately", () => {
    const limiter = newLimiter();
    takeTimes(limiter, "a", 3);

    expect(limiter.take("b").allowed).toBe(true);
  });

  it("forgets a key on reset", () => {
    const limiter = newLimiter();
    takeTimes(limiter, "a", 3);
    limiter.reset("a");

    expect(limiter.take("a").allowed).toBe(true);
  });

  it("drops the oldest key when full", () => {
    const limiter = newLimiter(2);
    takeTimes(limiter, "a", 3);
    takeTimes(limiter, "b", 3);
    limiter.take("c");

    expect(limiter.take("b").allowed).toBe(false);
    expect(limiter.take("a").allowed).toBe(true);
  });
});
