import { and, asc, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { fares, lines } from "@/db/schema";
import { FARE_LABELS, type FareKind } from "@/lib/fares-rules";

export type CurrentFareGroup = {
  scope: string; // "Todas as linhas" ou "SUL · Eixo Sul"
  items: { kind: FareKind; label: string; amountCents: number; endsOn: string | null }[];
};

const today = sql`(now() at time zone 'America/Sao_Paulo')::date`;

// Tarifas em vigor hoje, agrupadas (para a tela pública)
export async function getCurrentFares(): Promise<CurrentFareGroup[]> {
  const rows = await db
    .select({
      kind: fares.kind,
      amountCents: fares.amountCents,
      endsOn: fares.endsOn,
      lineCode: lines.code,
      lineName: lines.name,
    })
    .from(fares)
    .leftJoin(lines, eq(fares.lineId, lines.id))
    .where(
      and(
        sql`${fares.startsOn} <= ${today}`,
        or(isNull(fares.endsOn), sql`${fares.endsOn} >= ${today}`),
        or(isNull(fares.lineId), and(eq(lines.active, true)))
      )
    )
    .orderBy(asc(lines.code), asc(fares.kind));

  const groups = new Map<string, CurrentFareGroup>();
  for (const row of rows) {
    const scope = row.lineCode ? `${row.lineCode} · ${row.lineName}` : "Todas as linhas";
    const group = groups.get(scope) ?? { scope, items: [] };
    group.items.push({
      kind: row.kind,
      label: FARE_LABELS[row.kind],
      amountCents: row.amountCents,
      endsOn: row.endsOn,
    });
    groups.set(scope, group);
  }

  // "Todas as linhas" primeiro
  return [...groups.values()].sort((a, b) =>
    a.scope === "Todas as linhas" ? -1 : b.scope === "Todas as linhas" ? 1 : a.scope.localeCompare(b.scope)
  );
}
