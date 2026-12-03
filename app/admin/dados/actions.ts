"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { lines, schedules } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-guard";
import { recordAudit } from "@/lib/audit";
import { parseScheduleCsv, type ParsedScheduleRow } from "@/lib/schedule-import";

const MAX_FILE_BYTES = 1_000_000; // 1 MB: sobra para milhares de horários

export type ImportSummaryRow = {
  code: string;
  before: number;
  after: number;
};

export type ImportResult =
  | { error: string; details?: string[] }
  | { ok: true; applied: boolean; summary: ImportSummaryRow[]; total: number };

async function readRows(
  formData: FormData
): Promise<
  | { rows: ParsedScheduleRow[] }
  | { error: string; details?: string[] }
> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Escolha um arquivo CSV." };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { error: "Arquivo grande demais (máximo 1 MB)." };
  }

  const parsed = parseScheduleCsv(await file.text());
  if ("errors" in parsed) {
    return { error: "O arquivo tem problemas. Nada foi alterado.", details: parsed.errors };
  }
  return { rows: parsed.rows };
}

// mode "preview" só mostra o que mudaria; "apply" grava (tudo ou nada).
// Regra: para cada linha que aparece no arquivo, os horários dela (ida)
// são SUBSTITUÍDOS pelos do arquivo. Linhas que não aparecem não mudam.
export async function importSchedulesAction(
  formData: FormData
): Promise<ImportResult> {
  const admin = await requireAdmin("content.write");
  const apply = formData.get("mode") === "apply";

  const read = await readRows(formData);
  if ("error" in read) return read;

  const codes = [...new Set(read.rows.map((r) => r.lineCode))];
  const known = await db
    .select({ id: lines.id, code: lines.code })
    .from(lines)
    .where(inArray(lines.code, codes));
  const idByCode = new Map(known.map((l) => [l.code, l.id] as const));

  const unknown = codes.filter((code) => !idByCode.has(code));
  if (unknown.length > 0) {
    return {
      error: "Há linhas no arquivo que não existem no sistema. Nada foi alterado.",
      details: unknown.map((code) => `Linha "${code}" não cadastrada.`),
    };
  }

  const existing = await db
    .select({ lineId: schedules.lineId })
    .from(schedules)
    .where(
      and(
        eq(schedules.direction, 0),
        inArray(schedules.lineId, [...idByCode.values()])
      )
    );
  const beforeByLine = new Map<number, number>();
  for (const row of existing) {
    beforeByLine.set(row.lineId, (beforeByLine.get(row.lineId) ?? 0) + 1);
  }

  const summary: ImportSummaryRow[] = codes.map((code) => ({
    code,
    before: beforeByLine.get(idByCode.get(code)!) ?? 0,
    after: read.rows.filter((r) => r.lineCode === code).length,
  }));

  if (!apply) {
    return { ok: true, applied: false, summary, total: read.rows.length };
  }

  const lineIds = [...idByCode.values()];
  const inserts = read.rows.map((r) => ({
    lineId: idByCode.get(r.lineCode)!,
    direction: 0,
    dayType: r.day,
    departureTime: r.time,
  }));

  // Apaga e grava de uma vez: se algo falhar, nada muda
  await db.batch([
    db
      .delete(schedules)
      .where(and(eq(schedules.direction, 0), inArray(schedules.lineId, lineIds))),
    db.insert(schedules).values(inserts),
  ]);

  revalidatePath("/", "layout");
  revalidatePath("/horarios");
  revalidatePath("/admin/horarios");

  await recordAudit(
    admin,
    "data.import",
    `Importação CSV de horários: ${codes.length} linha(s), ${inserts.length} horários`,
    { lines: summary }
  );

  return { ok: true, applied: true, summary, total: inserts.length };
}
