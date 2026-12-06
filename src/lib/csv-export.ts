const FORMULA_TRIGGER_REGEX = /^[=+\-@\t\r]/;
const CSV_QUOTE_TRIGGER_REGEX = /[",\r\n]/;

function stringifyCsvValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  }
  return String(value);
}

/**
 * Sanitizes a single CSV cell according to RFC 4180 and neutralizes
 * spreadsheet formula injection (=, +, -, @, tab, CR) by prefixing `'`.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = stringifyCsvValue(value);
  const neutralized = FORMULA_TRIGGER_REGEX.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');

  if (CSV_QUOTE_TRIGGER_REGEX.test(neutralized)) {
    return `"${escaped}"`;
  }
  return escaped;
}

/**
 * Builds an RFC 4180 CSV document prefixed with UTF-8 BOM (\uFEFF) so
 * Vietnamese diacritics open cleanly in Microsoft Excel on Windows.
 */
export function buildCsvWithBom(
  headers: string[],
  rows: unknown[][]
): string {
  const headerLine = headers.map(sanitizeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(sanitizeCsvCell).join(","));
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
}
