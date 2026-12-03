import { count, desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";
import { ingestLog, livePositions } from "@/db/ingest-schema";
import { requireAdmin } from "@/lib/admin-guard";
import { can } from "@/lib/permissions";
import { pruneAction, reprocessAction } from "./actions";

const PAGE_SIZE = 100;

const STATUS = {
  accepted: { label: "Aceita", style: "bg-emerald-900 text-emerald-200" },
  rejected: { label: "Rejeitada", style: "bg-red-900 text-red-200" },
  duplicate: { label: "Duplicada", style: "bg-amber-900 text-amber-200" },
  ignored: { label: "Ignorada", style: "bg-slate-700 text-slate-200" },
} as const;
type Status = keyof typeof STATUS;

const formatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "medium",
});

type SearchParams = Promise<{ status?: string; msg?: string }>;

async function Gate({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin("audit.view");
  const canManage = can(admin.role, "settings.write");

  const params = await searchParams;
  const status =
    params.status && params.status in STATUS ? (params.status as Status) : null;

  const [totals, rows, positions] = await Promise.all([
    db
      .select({ status: ingestLog.status, total: count() })
      .from(ingestLog)
      .where(sql`${ingestLog.receivedAt} > now() - interval '24 hours'`)
      .groupBy(ingestLog.status),
    db
      .select()
      .from(ingestLog)
      .where(status ? eq(ingestLog.status, status) : undefined)
      .orderBy(desc(ingestLog.receivedAt), desc(ingestLog.id))
      .limit(PAGE_SIZE),
    db.select().from(livePositions).orderBy(livePositions.vehicleId),
  ]);

  const totalOf = (key: Status) => totals.find((t) => t.status === key)?.total ?? 0;
  const configured = Boolean(process.env.INGEST_API_KEY?.trim());
  const provider = process.env.BUS_PROVIDER ?? "simulator";

  return (
    <div className="mt-6 space-y-6">
      {params.msg && (
        <p role="status" className="rounded bg-emerald-950 p-3 text-sm text-emerald-200">
          {params.msg}
        </p>
      )}

      <section className="rounded-lg bg-slate-800 p-4 text-sm">
        <h2 className="font-semibold">Situação</h2>
        <ul className="mt-2 space-y-1 text-slate-300">
          <li>
            Endereço: <code>POST /api/ingest/positions</code> (chave em{" "}
            <code>Authorization: Bearer ...</code>)
          </li>
          <li>
            Chave de acesso:{" "}
            {configured ? "configurada" : "NÃO configurada (INGEST_API_KEY)"}
          </li>
          <li>
            Fonte das posições no mapa:{" "}
            <strong>
              {provider === "ingest" ? "dados recebidos da empresa" : "simulador"}
            </strong>{" "}
            (BUS_PROVIDER={provider})
          </li>
        </ul>
      </section>

      <section aria-labelledby="h24">
        <h2 id="h24" className="font-semibold">
          Últimas 24 horas
        </h2>
        <ul className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {(Object.keys(STATUS) as Status[]).map((key) => (
            <li key={key} className="rounded-lg bg-slate-800 p-3">
              <p className="text-xs text-slate-400">{STATUS[key].label}s</p>
              <p className="text-2xl font-bold tabular-nums">{totalOf(key)}</p>
            </li>
          ))}
        </ul>
      </section>

      {canManage && (
        <section className="flex flex-wrap gap-3">
          <form action={reprocessAction}>
            <button
              type="submit"
              className="min-h-11 rounded bg-blue-600 px-4 text-sm font-semibold text-white"
            >
              Reprocessar rejeitadas
            </button>
          </form>
          <form action={pruneAction}>
            <button
              type="submit"
              className="min-h-11 rounded bg-slate-700 px-4 text-sm text-white"
            >
              Limpar registros antigos
            </button>
          </form>
          <p className="basis-full text-xs text-slate-400">
            Reprocessar tenta de novo as rejeitadas (por exemplo, depois de
            cadastrar o veículo que faltava). Mensagens já aceitas não são
            aplicadas duas vezes. A limpeza apaga registros com mais de 30 dias.
          </p>
        </section>
      )}

      <section aria-labelledby="pos">
        <h2 id="pos" className="font-semibold">
          Última posição de cada veículo
        </h2>
        {positions.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">Nenhuma posição recebida ainda.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {positions.map((p) => (
              <li key={p.vehicleId} className="rounded bg-slate-800 px-3 py-2">
                <strong>{p.vehicleId}</strong>: {p.latitude.toFixed(5)},{" "}
                {p.longitude.toFixed(5)} · leitura {formatter.format(p.sentAt)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="log">
        <h2 id="log" className="font-semibold">
          Registro de mensagens (últimas {PAGE_SIZE})
        </h2>
        <nav aria-label="Filtrar por situação" className="mt-2 flex flex-wrap gap-2 text-sm">
          <Link
            href="/admin/integracao"
            className={`rounded px-3 py-1.5 ${status === null ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-300"}`}
          >
            Todas
          </Link>
          {(Object.keys(STATUS) as Status[]).map((key) => (
            <Link
              key={key}
              href={`/admin/integracao?status=${key}`}
              className={`rounded px-3 py-1.5 ${status === key ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-300"}`}
            >
              {STATUS[key].label}s
            </Link>
          ))}
        </nav>

        {rows.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">Nenhuma mensagem registrada.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {rows.map((row) => (
              <li key={row.id} className="rounded-lg bg-slate-800 p-3 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <span className={`rounded px-2 py-0.5 text-xs font-semibold ${STATUS[row.status].style}`}>
                    {STATUS[row.status].label}
                  </span>
                  <span className="text-slate-400">{formatter.format(row.receivedAt)}</span>
                  <span>veículo {row.vehicleId ?? "?"}</span>
                  {row.attempts > 1 && (
                    <span className="text-xs text-slate-400">({row.attempts} tentativas)</span>
                  )}
                </p>
                <p className="mt-1 break-all text-xs text-slate-400">
                  messageId: {row.messageId ?? "—"}
                </p>
                {row.reason && <p className="mt-1 text-xs text-amber-200">{row.reason}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function IntegrationPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-28 text-white sm:p-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold">Integração</h1>
        <p className="mt-1 text-sm text-slate-400">
          Posições recebidas da empresa de ônibus: o que entrou, o que foi
          rejeitado e por quê.
        </p>
        <Suspense fallback={<div className="mt-6 h-72 animate-pulse rounded-lg bg-slate-800" />}>
          <Gate searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
