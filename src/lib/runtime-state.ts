const SHUTTING_DOWN_KEY = Symbol.for("travelvn.runtime.shuttingDown");
const STARTED_AT_KEY = Symbol.for("travelvn.runtime.startedAt");

interface GlobalRuntimeState {
  [SHUTTING_DOWN_KEY]?: boolean;
  [STARTED_AT_KEY]?: number;
}

/**
 * Use Symbol.for keys on globalThis so both Next.js route handlers and
 * any in-process runtime wrapper / instrumentation hook share one state.
 */
function getRuntimeStore(): GlobalRuntimeState {
  const store = globalThis as unknown as GlobalRuntimeState;
  if (store[STARTED_AT_KEY] === undefined) {
    store[STARTED_AT_KEY] = Date.now();
  }
  return store;
}

export function isShuttingDown(): boolean {
  return Boolean(getRuntimeStore()[SHUTTING_DOWN_KEY]);
}

export function markShuttingDown(): void {
  getRuntimeStore()[SHUTTING_DOWN_KEY] = true;
}

export function getUptimeSeconds(): number {
  const startedAt = getRuntimeStore()[STARTED_AT_KEY] ?? Date.now();
  return Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
}
