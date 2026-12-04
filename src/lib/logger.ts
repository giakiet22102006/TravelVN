export type LogLevel = "info" | "warn" | "error";

export type LogContext = Record<string, unknown>;

export interface SerializedError {
  name: string;
  message: string;
  stack?: string;
}

export interface LogEntry {
  level: LogLevel;
  timestamp: string;
  message: string;
  context?: LogContext;
  error?: SerializedError;
}

function serializeError(error: unknown): SerializedError | undefined {
  if (error === undefined || error === null) {
    return undefined;
  }

  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      ...(error.stack ? { stack: error.stack } : {}),
    };
  }

  if (typeof error === "string") {
    return { name: "Error", message: error };
  }

  return { name: "UnknownError", message: String(error) };
}

function safeStringify(entry: LogEntry): string {
  const seen = new WeakSet<object>();
  return JSON.stringify(entry, (_key, value: unknown) => {
    if (typeof value === "bigint") {
      return value.toString();
    }
    if (typeof value === "object" && value !== null) {
      if (seen.has(value)) {
        return "[Circular]";
      }
      seen.add(value);
    }
    return value;
  });
}

function emit(
  level: LogLevel,
  message: string,
  context?: LogContext,
  error?: unknown
): void {
  const serializedError = serializeError(error);
  const entry: LogEntry = {
    level,
    timestamp: new Date().toISOString(),
    message,
    ...(context && Object.keys(context).length > 0 ? { context } : {}),
    ...(serializedError ? { error: serializedError } : {}),
  };

  const payload = safeStringify(entry);

  /* eslint-disable no-console */
  if (level === "error") {
    console.error(payload);
  } else if (level === "warn") {
    console.warn(payload);
  } else {
    console.info(payload);
  }
  /* eslint-enable no-console */
}

export const logger = {
  info(message: string, context?: LogContext): void {
    emit("info", message, context);
  },

  warn(message: string, context?: LogContext, error?: unknown): void {
    emit("warn", message, context, error);
  },

  error(message: string, error?: unknown, context?: LogContext): void {
    emit("error", message, context, error);
  },
};
