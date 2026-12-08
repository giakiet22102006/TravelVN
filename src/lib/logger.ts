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

export interface Logger {
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext, error?: unknown): void;
  error(message: string, error?: unknown, context?: LogContext): void;
}

const REDACTED = "[REDACTED]";
const MAX_REDACTION_DEPTH = 10;

const SENSITIVE_KEY_REGEX =
  /pass(word)?|secret|token|authorization|cookie|apikey|api_key|otp|jwt|dsn/i;

const SENSITIVE_QUERY_PARAM_REGEX =
  /([?&](?:[^=&#\s]*?(?:token|secret|key|pass(?:word)?|otp|jwt|dsn)|code)=)([^&#\s]+)/gi;

const URL_CREDENTIALS_REGEX = /([a-z][a-z0-9+.-]*:\/\/)([^/\s@]+)@/gi;
const BEARER_TOKEN_REGEX = /(\bBearer\s+)[A-Za-z0-9\-._~+/]+=*/gi;

/**
 * Redact secrets embedded inside URLs (query strings like ?token=, ?code=, ?key=,
 * ?secret=, URL userinfo credentials/DSNs) and inline Bearer tokens.
 */
export function redactUrlSecrets(str: string): string {
  return str
    .replace(SENSITIVE_QUERY_PARAM_REGEX, `$1${REDACTED}`)
    .replace(URL_CREDENTIALS_REGEX, `$1${REDACTED}@`)
    .replace(BEARER_TOKEN_REGEX, `$1${REDACTED}`);
}

function redactObject(
  input: Record<string, unknown>,
  seen: WeakSet<object>,
  depth: number
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input)) {
    result[key] = SENSITIVE_KEY_REGEX.test(key)
      ? REDACTED
      : redactRecursive(val, seen, depth + 1);
  }
  return result;
}

function redactRecursive(
  value: unknown,
  seen: WeakSet<object>,
  depth: number
): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return redactUrlSecrets(value);
  }

  if (typeof value !== "object") {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactUrlSecrets(value.message),
      ...(value.stack ? { stack: redactUrlSecrets(value.stack) } : {}),
    };
  }

  if (seen.has(value)) {
    return "[Circular]";
  }

  if (depth >= MAX_REDACTION_DEPTH) {
    return "[MaxDepth]";
  }

  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactRecursive(item, seen, depth + 1));
  }

  return redactObject(value as Record<string, unknown>, seen, depth);
}

/**
 * Recursively redact sensitive keys and secret-bearing URLs/strings
 * so PII/credentials never leak into structured JSON logs.
 */
export function redactSensitiveData<T>(value: T): unknown {
  return redactRecursive(value, new WeakSet<object>(), 0);
}

function serializeError(error: unknown): SerializedError | undefined {
  if (error === undefined || error === null) {
    return undefined;
  }

  if (error instanceof Error) {
    return {
      name: error.name,
      message: redactUrlSecrets(error.message),
      ...(error.stack ? { stack: redactUrlSecrets(error.stack) } : {}),
    };
  }

  if (typeof error === "string") {
    return { name: "Error", message: redactUrlSecrets(error) };
  }

  return { name: "UnknownError", message: redactUrlSecrets(String(error)) };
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
  const redactedContext =
    context && Object.keys(context).length > 0
      ? (redactSensitiveData(context) as LogContext)
      : undefined;

  const entry: LogEntry = {
    level,
    timestamp: new Date().toISOString(),
    message: redactUrlSecrets(message),
    ...(redactedContext ? { context: redactedContext } : {}),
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

export const logger: Logger = {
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

/**
 * Create a scoped logger that automatically binds requestId (and optional
 * base context) to every structured log line for cross-service correlation.
 */
export function withRequestContext(
  requestId: string,
  baseContext?: LogContext
): Logger {
  const mergeContext = (context?: LogContext): LogContext => ({
    ...baseContext,
    ...context,
    requestId,
  });

  return {
    info(message: string, context?: LogContext): void {
      emit("info", message, mergeContext(context));
    },

    warn(message: string, context?: LogContext, error?: unknown): void {
      emit("warn", message, mergeContext(context), error);
    },

    error(message: string, error?: unknown, context?: LogContext): void {
      emit("error", message, mergeContext(context), error);
    },
  };
}
