/**
 * Helpers para neutralizar inyección de fórmulas en exportaciones CSV/XLSX.
 * Cualquier celda que comience con =, +, -, @, TAB o CR recibe un prefijo '.
 */

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function neutralizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function hasDangerousFormulaPrefix(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  return FORMULA_PREFIX_RE.test(String(value));
}

export function toSafeCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(neutralizeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(neutralizeCsvCell).join(","));
  }
  // BOM UTF-8 para compatibilidad directa con Excel en Windows/Mac
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
