// CSV for Excel with Indonesian regional settings: ";" separator (Excel there expects it,
// since "," is the decimal mark), a UTF-8 BOM so emoji and accents survive, CRLF line ends.

const SEPARATOR = ";";
const BOM = "﻿";

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => string | number | null | undefined;
}

function cell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";

  // Text starting with these would run as a formula in Excel
  let text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[;"\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const lines = [
    columns.map((c) => cell(c.header)).join(SEPARATOR),
    ...rows.map((row) => columns.map((c) => cell(c.value(row))).join(SEPARATOR)),
  ];
  return BOM + lines.join("\r\n") + "\r\n";
}
