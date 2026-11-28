export type AttemptLimiterOptions = {
  readonly maxAttempts: number;
  readonly windowMs: number;
  /** Upper bound on remembered keys, so memory cannot grow without limit. */
  readonly maxKeys: number;
};

type Window = { attempts: number; readonly resetAt: number };

export type AttemptResult =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly retryAfterSeconds: number };

export type AttemptLimiter = {
  /**
   * Records an attempt and says whether it may go ahead. Call it before the
   * slow work, so parallel requests cannot all slip under the limit.
   */
  take(key: string): AttemptResult;
  reset(key: string): void;
};

/**
 * Counts attempts per key in fixed time windows. Held in memory: counts are
 * lost on restart and are not shared between app instances.
 */
export function createAttemptLimiter(
  options: AttemptLimiterOptions,
): AttemptLimiter {
  // Insertion order is also expiry order, because every window is as long.
  const windows = new Map<string, Window>();

  /** Drops expired windows, then the oldest ones if still full. */
  function makeRoom(now: number): void {
    for (const [key, window] of windows) {
      if (window.resetAt > now && windows.size < options.maxKeys) {
        break;
      }
      windows.delete(key);
    }
  }

  return {
    take(key: string): AttemptResult {
      const now = Date.now();
      let window = windows.get(key);

      if (!window || window.resetAt <= now) {
        windows.delete(key);
        makeRoom(now);
        window = { attempts: 0, resetAt: now + options.windowMs };
        windows.set(key, window);
      }

      if (window.attempts >= options.maxAttempts) {
        return {
          allowed: false,
          retryAfterSeconds: Math.ceil((window.resetAt - now) / 1000),
        };
      }
      window.attempts += 1;
      return { allowed: true };
    },

    reset(key: string): void {
      windows.delete(key);
    },
  };
}
