import { setTimeout as sleep } from "node:timers/promises";

import { getDb } from "@/db/index";
import { createProviderRegistry } from "@/lib/providers/provider.registry";
import { processNextOrder } from "@/services/provisioning.service";

const IDLE_WAIT_MS = 2000;
const ERROR_WAIT_MS = 5000;

/** With --once the worker exits when no order is waiting. */
const once = process.argv.includes("--once");

const stop = new AbortController();
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    console.log("Stopping after the current order.");
    stop.abort();
  });
}

function pause(ms: number): Promise<void> {
  // Rejects when the worker is asked to stop, which just ends the wait.
  return sleep(ms, undefined, { signal: stop.signal }).catch(() => {});
}

async function run(): Promise<void> {
  const database = getDb();
  const providers = createProviderRegistry();
  console.log("Worker started.");

  while (!stop.signal.aborted) {
    try {
      const result = await processNextOrder(database, providers);
      if (result.outcome !== "idle") {
        console.log(`Order ${result.orderId}: ${result.outcome}`);
      } else if (once) {
        break;
      } else {
        await pause(IDLE_WAIT_MS);
      }
    } catch (error) {
      // An order left half done is taken over when its lease runs out.
      console.error("Worker error.", error);
      if (once) {
        throw error;
      }
      await pause(ERROR_WAIT_MS);
    }
  }

  await database.$client.end();
  console.log("Worker stopped.");
}

run().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
