import type { EngineConfig, StepEvent } from "./types.js";

// Minimal capability-engine loop (see the full pattern in capability-engine-pattern).
// Every step emits an event — nothing can happen silently.
export const runAgent = async (message: string, config: EngineConfig) => {
  const emit = (event: StepEvent) => config.onStep?.(event);
  const maxSteps = config.maxSteps ?? 5;
  let validationFailures = 0;

  for (let step = 1; step <= maxSteps; step += 1) {
    const proposal = config.router(message, validationFailures);
    emit({ type: "route", capability: proposal.capability, input: proposal.input });

    const capability = config.capabilities.find((c) => c.name === proposal.capability);
    if (!capability) {
      emit({ type: "error", code: "CAPABILITY_NOT_FOUND", message: proposal.capability });
      return { status: "failed" as const, steps: step };
    }

    const parsed = capability.schema.safeParse(proposal.input);
    if (!parsed.success) {
      validationFailures += 1;
      emit({
        type: "validate",
        capability: capability.name,
        valid: false,
        issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      });
      continue; // feedback loop — the router sees the failure count and corrects
    }
    emit({ type: "validate", capability: capability.name, valid: true });

    try {
      await capability.execute(parsed.data);
      emit({ type: "execute", capability: capability.name, ok: true });
      emit({ type: "complete", steps: step });
      return { status: "completed" as const, steps: step };
    } catch {
      emit({ type: "execute", capability: capability.name, ok: false, errorCode: "EXECUTION_FAILED" });
    }
  }

  emit({ type: "error", code: "MAX_STEPS_EXCEEDED", message: `gave up after ${maxSteps} steps` });
  return { status: "failed" as const, steps: maxSteps };
};
