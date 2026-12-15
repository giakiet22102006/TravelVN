const DUMMY_ORIGIN = "http://localhost";
const SENTINEL_ORIGIN = "http://sentinel.invalid";

function hasAsciiControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function isUnsafeRelativePath(value: string): boolean {
  return (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\") ||
    value.includes("\\") ||
    hasAsciiControlChar(value)
  );
}

function isValidParsedOriginPath(
  parsed: URL,
  expectedOrigin: string,
  expectedHost: string
): boolean {
  return (
    parsed.origin === expectedOrigin &&
    parsed.host === expectedHost &&
    parsed.username === "" &&
    parsed.password === "" &&
    parsed.pathname.startsWith("/") &&
    !parsed.pathname.startsWith("//") &&
    !parsed.pathname.startsWith("/\\")
  );
}

/**
 * Pure isomorphic open-redirect guard.
 * Returns a normalized same-origin relative path, or null if the input is unsafe.
 */
export function sanitizeNextPath(raw: string | null | undefined): string | null {
  const rawNext = (raw || "").trim();
  if (isUnsafeRelativePath(rawNext)) {
    return null;
  }

  try {
    const parsed = new URL(rawNext, DUMMY_ORIGIN);
    if (
      !isValidParsedOriginPath(parsed, DUMMY_ORIGIN, "localhost") ||
      /%5c/i.test(parsed.pathname)
    ) {
      return null;
    }

    const candidate = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (
      isUnsafeRelativePath(candidate) ||
      /%(?:0[0-9a-f]|1[0-9a-f]|7f)/i.test(candidate)
    ) {
      return null;
    }

    const reparsed = new URL(candidate, SENTINEL_ORIGIN);
    if (
      !isValidParsedOriginPath(
        reparsed,
        SENTINEL_ORIGIN,
        "sentinel.invalid"
      )
    ) {
      return null;
    }

    return candidate;
  } catch {
    return null;
  }
}

export function sanitizeRedirectPath(
  raw: string | null | undefined,
  fallback = "/"
): string {
  return sanitizeNextPath(raw) ?? fallback;
}
