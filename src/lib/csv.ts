export function toCsv(rows: (string | number | null | undefined)[][], sep = ","): string {
  const cell = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    // Neutralise spreadsheet formula injection from guest-provided text.
    const risky = /^[=@\t\r]/.test(s) || (/^[+-]/.test(s) && !/^[+-][\d\s().-]*$/.test(s));
    const safe = risky ? `'${s}` : s;
    return /["\n\r,;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  // BOM so Excel opens UTF-8 (accents!) correctly.
  return "\uFEFF" + rows.map((r) => r.map(cell).join(sep)).join("\r\n");
}
