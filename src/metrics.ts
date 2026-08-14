import type { StepEvent } from "./types.js";

// The three alarms that catch silent degradation before users do:
//   1. validation-rejection rate  (provider drift)
//   2. retries per request        (schema mismatch, prompt rot)
//   3. execution failures by code (broken tools)
export const createMetrics = () => {
  let requests = 0;
  let routes = 0;
  let rejections = 0;
  const failuresByCode: Record<string, number> = {};

  const onStep = (event: StepEvent) => {
    if (event.type === "route") routes += 1;
    if (event.type === "validate" && !event.valid) rejections += 1;
    if (event.type === "execute" && !event.ok && event.errorCode)
      failuresByCode[event.errorCode] = (failuresByCode[event.errorCode] ?? 0) + 1;
    if (event.type === "error")
      failuresByCode[event.code] = (failuresByCode[event.code] ?? 0) + 1;
  };

  const startRequest = () => {
    requests += 1;
  };

  const report = () => {
    const rejectionRate = routes === 0 ? 0 : rejections / routes;
    const retriesPerRequest = requests === 0 ? 0 : (routes - requests) / requests;
    return {
      requests,
      routes,
      rejections,
      rejectionRate: Number(rejectionRate.toFixed(2)),
      retriesPerRequest: Number(retriesPerRequest.toFixed(2)),
      failuresByCode,
      alarms: [
        ...(rejectionRate > 0.2 ? ["ALERT: rejection rate above 20% — provider drift?"] : []),
        ...(retriesPerRequest > 0.5 ? ["ALERT: retries trending up — schema mismatch?"] : []),
        ...(Object.keys(failuresByCode).length > 0
          ? ["ALERT: execution failures present — check error codes"]
          : []),
      ],
    };
  };

  return { onStep, startRequest, report };
};
