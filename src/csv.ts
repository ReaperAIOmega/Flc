/** Quote every cell and neutralize spreadsheet formulas in untrusted customer text. */
export const csvField = (value: unknown): string => {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[\s\u0000-\u001f]*[=+@-]/u.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const toCsv = (columns: string[], rows: Record<string, unknown>[]): string =>
  "\uFEFF" + [columns.map(csvField).join(","), ...rows.map((row) => columns.map((key) => csvField(row[key])).join(","))].join("\r\n") + "\r\n";
