import { asc, desc, eq } from "drizzle-orm";
import { Suspense } from "react";
import { db } from "@/db";
import { fares, lines } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-guard";
import { brDate } from "@/lib/date-input";
import { FARE_LABELS, formatMoney } from "@/lib/fares-rules";
import { getSaoPauloDateKey } from "@/lib/time";
import { FareManager, type FareRow } from "./fare-manager";

async function Gate() {
  await requireAdmin("content.write");

  const [fareRows, lineRows] = await Promise.all([
    db
      .select({
        id: fares.id,
        kind: fares.kind,
        amountCents: fares.amountCents,
        startsOn: fares.startsOn,
        endsOn: fares.endsOn,
        lineCode: lines.code,
        lineName: lines.name,
      })
      .from(fares)
      .leftJoin(lines, eq(fares.lineId, lines.id))
      .orderBy(desc(fares.startsOn), asc(fares.kind)),
    db.select({ id: lines.id, code: lines.code, name: lines.name }).from(lines).orderBy(asc(lines.code)),
  ]);

  const today = getSaoPauloDateKey();
  const rows: FareRow[] = fareRows.map((row) => ({
    id: row.id,
    scope: row.lineCode ? `${row.lineCode} · ${row.lineName}` : "Todas as linhas",
    label: FARE_LABELS[row.kind],
    amount: formatMoney(row.amountCents),
    startsOn: brDate(row.startsOn),
    endsOn: row.endsOn ? brDate(row.endsOn) : null,
    status:
      row.startsOn > today ? "futura" : row.endsOn && row.endsOn < today ? "encerrada" : "vigente",
  }));

  return (
    <FareManager
      rows={rows}
      lines={lineRows.map((l) => ({ id: l.id, label: `${l.code} · ${l.name}` }))}
    />
  );
}

export default function FaresPage() {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-28 text-white sm:p-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold">Tarifas</h1>
        <p className="mt-1 text-sm text-slate-400">
          Valores com data de início e fim. As tarifas em vigor aparecem para o
          passageiro na tela de Horários. Para mudar um valor, cadastre a nova
          tarifa com a data de início (e encerre a antiga).
        </p>
        <Suspense fallback={<div className="mt-6 h-72 animate-pulse rounded-lg bg-slate-800" />}>
          <Gate />
        </Suspense>
      </div>
    </main>
  );
}
