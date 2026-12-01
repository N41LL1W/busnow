import { parseCsv } from "./csv";

export const DAY_LABELS = {
  weekday: "Segunda a sexta",
  saturday: "Sábado",
  sunday: "Domingo",
} as const;

export type ImportDay = keyof typeof DAY_LABELS;

export type ParsedScheduleRow = {
  lineCode: string;
  day: ImportDay;
  time: string; // "HH:MM"
};

const DAY_ALIASES: Record<string, ImportDay> = {
  weekday: "weekday",
  "segunda a sexta": "weekday",
  "dia util": "weekday",
  saturday: "saturday",
  sabado: "saturday",
  sunday: "sunday",
  domingo: "sunday",
  "domingo/feriado": "sunday",
};

function normalize(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export const MAX_IMPORT_ROWS = 5000;

// Formato esperado (o mesmo da exportação): linha;tipo_dia;saida
// Devolve as linhas válidas OU a lista de erros (com o número da linha).
export function parseScheduleCsv(
  content: string
): { rows: ParsedScheduleRow[] } | { errors: string[] } {
  const table = parseCsv(content);
  if (table.length === 0) return { errors: ["O arquivo está vazio."] };

  const header = table[0].map(normalize);
  const iLine = header.indexOf("linha");
  const iDay = header.findIndex((h) => h === "tipo_dia" || h === "dia");
  const iTime = header.findIndex((h) => h === "saida" || h === "horario");
  if (iLine < 0 || iDay < 0 || iTime < 0) {
    return {
      errors: [
        "Cabeçalho inválido. A primeira linha deve ter as colunas: linha;tipo_dia;saida",
      ],
    };
  }

  const body = table.slice(1);
  if (body.length > MAX_IMPORT_ROWS) {
    return { errors: [`O arquivo tem linhas demais (máximo ${MAX_IMPORT_ROWS}).`] };
  }

  const errors: string[] = [];
  const seen = new Set<string>();
  const rows: ParsedScheduleRow[] = [];

  body.forEach((cells, index) => {
    const number = index + 2; // +1 do cabeçalho, +1 porque começa em 1
    const lineCode = (cells[iLine] ?? "").trim();
    const day = DAY_ALIASES[normalize(cells[iDay] ?? "")];
    const timeMatch = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec((cells[iTime] ?? "").trim());

    if (!lineCode) errors.push(`Linha ${number}: código da linha em branco.`);
    else if (!day)
      errors.push(
        `Linha ${number}: tipo_dia "${cells[iDay] ?? ""}" inválido (use weekday, saturday ou sunday).`
      );
    else if (!timeMatch)
      errors.push(`Linha ${number}: horário "${cells[iTime] ?? ""}" inválido (use 06:30).`);
    else {
      const time = `${timeMatch[1].padStart(2, "0")}:${timeMatch[2]}`;
      const key = `${lineCode}|${day}|${time}`;
      if (!seen.has(key)) {
        seen.add(key);
        rows.push({ lineCode, day, time });
      }
    }
  });

  if (errors.length > 0) return { errors: errors.slice(0, 20) };
  if (rows.length === 0) return { errors: ["Nenhum horário encontrado no arquivo."] };
  return { rows };
}