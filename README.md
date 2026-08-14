# agent-observability-pattern

Make silent AI-agent failures **impossible**: 5 events, 1 JSON logger, 3 alarms.

Companion repo to the video — the minimal, runnable version of agent
observability. For the full engine pattern (validation, retry, state), see
[capability-engine-pattern](https://github.com/gauravthorath/capability-engine-pattern).

## The problem

Your agent recovers from a bad tool call and you never know it happened.
Status 200. Demo works. Meanwhile your retry rate doubled (2× token cost) and
the day retries stop working, you get an outage with zero warning.
Most agent failures are **silent** — not error-coded.

## The pattern

**1. The loop emits five events** (`src/types.ts`, `src/engine.ts`):

```
route → validate → execute → complete | error
```

**2. One callback turns them into structured logs** (`src/logger.ts`, ~10 lines):

```json
{"ts":"…","requestId":"req-001","type":"validate","capability":"get_weather","valid":false,"issues":["units: Invalid enum value…"]}
```

**3. Three alarms catch degradation before users do** (`src/metrics.ts`):

| Alarm | Signal |
|-------|--------|
| Validation-rejection rate > 20% | provider/model drift |
| Retries per request trending up | schema mismatch, prompt rot |
| Execution failures by error code | broken tools |

## Run it

```bash
pnpm install       # or npm install

pnpm run demo        # one request — every event streams as JSON
pnpm run demo:drift  # 2 "weeks" of traffic — week 2 the provider drifts, alarms fire
```

No API key, no network — deterministic mock router.

## License

MIT
