// CSV para abrir direto no Excel brasileiro: separador ";" e BOM UTF-8
// (o BOM faz o Excel entender os acentos).
export const CSV_SEPARATOR = ";";
const BOM = "﻿";

function escapeCell(value: string | number | boolean | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Proteção contra "injeção de fórmula": o Excel executa células que começam
  // com = + - @. Texto nosso nunca precisa começar assim.
  if (typeof value === "string" && /^[=+\-@]/.test(text)) text = `'${text}`;
  if (/[";\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(
  header: string[],
  rows: (string | number | boolean | null | undefined)[][]
): string {
  const lines = [header, ...rows].map((row) =>
    row.map(escapeCell).join(CSV_SEPARATOR)
  );
  return BOM + lines.join("\r\n") + "\r\n";
}

// Lê CSV (aceita ";" ou ","; aspas; quebras de linha dentro de aspas).
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const separator =
    (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0)
      ? ";"
      : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
    } else {
      cell += char;
    }
  }
  row.push(cell);
  if (row.some((value) => value.trim() !== "")) rows.push(row);

  return rows;
}