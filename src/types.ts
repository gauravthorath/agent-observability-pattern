import type { ZodType } from "zod";

// The five events. Full story of every agent run.
export type StepEvent =
  | { type: "route"; capability: string; input: unknown }
  | { type: "validate"; capability: string; valid: boolean; issues?: string[] }
  | { type: "execute"; capability: string; ok: boolean; errorCode?: string }
  | { type: "complete"; steps: number }
  | { type: "error"; code: string; message: string };

export type Capability = {
  name: string;
  schema: ZodType<unknown>;
  execute: (input: unknown) => Promise<unknown>;
};

export type ActionProposal = { capability: string; input: unknown };

export type Router = (
  message: string,
  validationFailures: number,
) => ActionProposal;

export type EngineConfig = {
  router: Router;
  capabilities: Capability[];
  maxSteps?: number;
  // One callback. Your entire window into the loop.
  onStep?: (event: StepEvent) => void;
};
