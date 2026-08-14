import { z } from "zod";
import { runAgent } from "./engine.js";
import { jsonLogger } from "./logger.js";
import { createMetrics } from "./metrics.js";
import type { Capability, Router } from "./types.js";

const weather: Capability = {
  name: "get_weather",
  schema: z.object({
    city: z.string().min(2),
    units: z.enum(["celsius", "fahrenheit"]),
  }),
  execute: async (input) => input,
};

// Mock router. Every Nth first attempt sends a bad enum — exactly what a
// provider/model update does to you in production. Deterministic on purpose.
const createRouter = (driftEveryN: number): Router => {
  let firstAttempts = 0;
  return (_message, validationFailures) => {
    if (validationFailures === 0) firstAttempts += 1;
    const drifted =
      driftEveryN > 0 && validationFailures === 0 && firstAttempts % driftEveryN === 0;
    return {
      capability: "get_weather",
      input: { city: "san francisco", units: drifted ? "metric" : "celsius" },
    };
  };
};

if (!process.argv.includes("--drift")) {
  // Part 1 — one request, every event visible as a JSON log line
  await runAgent("What's the weather in San Francisco?", {
    router: createRouter(1), // drifts on the first attempt → shows the recovery
    capabilities: [weather],
    onStep: jsonLogger("req-001"),
  });
} else {
  // Part 2 — two "weeks" of 25 requests. Week 2: the provider updated their
  // model and drift jumps from 1-in-25 to 1-in-2. The alarms catch it.
  const week1 = createMetrics();
  const week2 = createMetrics();
  const healthyRouter = createRouter(25); // 1-in-25 first attempts drift (~4%)
  const driftedRouter = createRouter(2); // 1-in-2 first attempts drift (50%)

  for (let i = 0; i < 25; i += 1) {
    week1.startRequest();
    await runAgent("weather?", {
      router: healthyRouter,
      capabilities: [weather],
      onStep: week1.onStep,
    });
  }
  for (let i = 0; i < 25; i += 1) {
    week2.startRequest();
    await runAgent("weather?", {
      router: driftedRouter,
      capabilities: [weather],
      onStep: week2.onStep,
    });
  }

  console.log("── week 1 · healthy ──");
  console.log(JSON.stringify(week1.report(), null, 2));
  console.log("\n── week 2 · provider updated their model ──");
  console.log(JSON.stringify(week2.report(), null, 2));
}
