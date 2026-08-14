import type { StepEvent } from "./types.js";

// The entire observability layer: one callback, one JSON line per event.
// Ships to any log stack you already run (Datadog, Loki, CloudWatch, stdout).
export const jsonLogger = (requestId: string) => (event: StepEvent) =>
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      requestId,
      ...event,
    }),
  );
