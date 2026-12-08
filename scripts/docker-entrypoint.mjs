import { spawn } from "node:child_process";
import path from "node:path";

const SHUTTING_DOWN_KEY = Symbol.for("travelvn.runtime.shuttingDown");
const STARTED_AT_KEY = Symbol.for("travelvn.runtime.startedAt");
const SHUTDOWN_GRACE_MS = Number(process.env.SHUTDOWN_GRACE_MS || 8000);

globalThis[SHUTTING_DOWN_KEY] = false;
globalThis[STARTED_AT_KEY] = Date.now();

function logEvent(level, message, context = {}) {
  const entry = {
    level,
    timestamp: new Date().toISOString(),
    message,
    context: {
      component: "docker-entrypoint",
      ...context,
    },
  };
  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

const serverEntry = path.resolve(process.cwd(), "server.js");
const child = spawn(process.execPath, [serverEntry], {
  stdio: "inherit",
  env: process.env,
});

let shuttingDown = false;
let forceExitTimer = null;

function beginGracefulShutdown(signal) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  globalThis[SHUTTING_DOWN_KEY] = true;
  logEvent("info", "Received shutdown signal; draining Next.js server", {
    signal,
    graceMs: SHUTDOWN_GRACE_MS,
    childPid: child.pid ?? null,
  });

  if (child.pid && !child.killed) {
    try {
      child.kill(signal);
    } catch (error) {
      logEvent("warn", "Failed forwarding shutdown signal to child", {
        signal,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  forceExitTimer = setTimeout(() => {
    logEvent("warn", "Grace period elapsed; forcing child exit cleanly", {
      graceMs: SHUTDOWN_GRACE_MS,
    });
    if (child.pid && !child.killed) {
      try {
        child.kill("SIGKILL");
      } catch {
        // Child may already have exited between check and kill
      }
    }
    process.exit(0);
  }, SHUTDOWN_GRACE_MS);
}

process.on("SIGTERM", () => beginGracefulShutdown("SIGTERM"));
process.on("SIGINT", () => beginGracefulShutdown("SIGINT"));

child.on("error", (error) => {
  if (forceExitTimer) {
    clearTimeout(forceExitTimer);
  }
  logEvent("error", "Failed to start Next.js standalone server", {
    error: error.message,
  });
  process.exit(shuttingDown ? 0 : 1);
});

child.on("exit", (code, signal) => {
  if (forceExitTimer) {
    clearTimeout(forceExitTimer);
  }

  if (shuttingDown) {
    logEvent("info", "Next.js server drained; exiting with code 0", {
      childCode: code,
      childSignal: signal,
    });
    process.exit(0);
  }

  logEvent("error", "Next.js server exited unexpectedly", {
    childCode: code,
    childSignal: signal,
  });
  process.exit(code ?? 1);
});
