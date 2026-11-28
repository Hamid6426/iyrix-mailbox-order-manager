type Options = {
  readonly maxAttempts: number;
  readonly windowMs: number;
  /** Upper bound on remembered keys, so memory cannot grow without limit. */
  readonly maxKeys: number;
};

type Window = { attempts: number; readonly resetAt: number };

export type AttemptResult =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly retryAfterSeconds: number };

/**
 * Counts attempts per key in fixed time windows. Held in memory: counts are
 * lost on restart and are not shared between app instances.
 */
export class AttemptLimiter {
  // Insertion order is also expiry order, because every window is as long.
  private readonly windows = new Map<string, Window>();

  constructor(private readonly options: Options) {}

  /**
   * Records an attempt and says whether it may go ahead. Call it before the
   * slow work, so parallel requests cannot all slip under the limit.
   */
  take(key: string): AttemptResult {
    const now = Date.now();
    let window = this.windows.get(key);

    if (!window || window.resetAt <= now) {
      this.windows.delete(key);
      this.makeRoom(now);
      window = { attempts: 0, resetAt: now + this.options.windowMs };
      this.windows.set(key, window);
    }

    if (window.attempts >= this.options.maxAttempts) {
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil((window.resetAt - now) / 1000),
      };
    }
    window.attempts += 1;
    return { allowed: true };
  }

  reset(key: string): void {
    this.windows.delete(key);
  }

  /** Drops expired windows, then the oldest ones if still full. */
  private makeRoom(now: number): void {
    for (const [key, window] of this.windows) {
      if (window.resetAt > now && this.windows.size < this.options.maxKeys) {
        break;
      }
      this.windows.delete(key);
    }
  }
}
