import { asc, desc, eq, sql } from "drizzle-orm";
import { Suspense } from "react";
import { db } from "@/db";
import { incidents, lines } from "@/db/schema";
import { getAttachmentItems } from "@/lib/attachments";
import { requireAdmin } from "@/lib/admin-guard";
import { INCIDENT_KINDS } from "@/lib/incidents";
import { IncidentManager, type IncidentRow } from "./incident-manager";

const fmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

function nowInSaoPauloLocal(): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date());
  return parts.replace(" ", "T");
}

async function Gate() {
  await requireAdmin("content.write");
  const [rows, lineRows] = await Promise.all([
    db
      .select({ incident: incidents, code: lines.code })
      .from(incidents)
      .leftJoin(lines, eq(incidents.lineId, lines.id))
      // abertas primeiro, depois as mais recentes
      .orderBy(sql`(${incidents.resolvedAt} is not null)`, desc(incidents.occurredAt))
      .limit(200),
    db.select({ id: lines.id, code: lines.code, name: lines.name }).from(lines).orderBy(asc(lines.code)),
  ]);

  const files = await getAttachmentItems("incident", rows.map((r) => r.incident.id));
  const data: IncidentRow[] = rows.map(({ incident: i, code }) => ({
    id: i.id,
    kindLabel: INCIDENT_KINDS[i.kind],
    when: fmt.format(i.occurredAt),
    line: code ? `Linha ${code}` : "",
    vehicle: i.vehicleCode ?? "",
    description: i.description,
    resolved: i.resolvedAt !== null,
    resolvedLabel: i.resolvedAt ? `Resolvida em ${fmt.format(i.resolvedAt)}` : "",
    resolution: i.resolution ?? "",
    files: files.get(i.id) ?? [],
  }));

  return (
    <IncidentManager
      incidents={data}
      lines={lineRows.map((l) => ({ id: l.id, label: `${l.code} · ${l.name}` }))}
      kinds={Object.entries(INCIDENT_KINDS).map(([value, label]) => ({ value, label }))}
      nowLocal={nowInSaoPauloLocal()}
    />
  );
}

export default function IncidentsPage() {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-28 text-white sm:p-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold">Ocorrências</h1>
        <p className="mt-1 text-sm text-slate-400">
          Registro de desvios, quebras, atrasos e acidentes, para histórico e
          cobrança junto à operadora.
        </p>
        <Suspense fallback={<div className="mt-6 h-72 animate-pulse rounded-lg bg-slate-800" />}>
          <Gate />
        </Suspense>
      </div>
    </main>
  );
}
