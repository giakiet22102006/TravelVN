/**
 * Canonical Vietnamese phone number normalizer.
 * Strips whitespace, dots, and hyphens, then normalizes +84 / 84 prefixes to leading 0.
 */
export function normalizePhone(phone: string): string {
  const cleaned = phone.trim().replace(/[\s.-]/g, "");
  return cleaned
    .replace(/^\+840?/, "0")
    .replace(/^840?(?=\d{9,10}$)/, "0");
}
