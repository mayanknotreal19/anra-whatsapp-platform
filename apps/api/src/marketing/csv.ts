import { parse } from "csv-parse/sync";

const formula = /^\s*[=+\-@]/;
export const spreadsheetSafe = (value: string) => formula.test(value) ? `'${value}` : value;
export const csvCell = (value: string) => `"${spreadsheetSafe(value).replaceAll('"', '""')}"`;

export function parseContactsCsv(csv: string): { rows: Record<string, string>[] } {
  const records = parse(csv, { bom: true, skip_empty_lines: true, relax_column_count: false, max_record_size: 100_000 }) as string[][];
  if (!records.length) throw new Error("CSV must include a phone column");
  if (records.length > 5_001) throw new Error("CSV cannot contain more than 5,000 rows");
  const headers = records[0].map((header) => header.trim());
  if (!headers.includes("phone")) throw new Error("CSV must include a phone column");
  if (new Set(headers).size !== headers.length) throw new Error("CSV contains duplicate columns");
  return { rows: records.slice(1).map((values) => Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? "").trim()]))) };
}
