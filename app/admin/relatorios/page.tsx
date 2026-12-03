import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { getSituationReport, getUsageReport } from "@/lib/reports";

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

const MAX_ITEMS = 15;

function dayLabel(key: string): string {
  const [, month, day] = key.split("-");
  return `${day}/${month}`;
}

async function Gate() {
  await requireAdmin("data.export");
  const [situation, usage] = await Promise.all([
    getSituationReport(),
    getUsageReport(30),
  ]);

  const attention = situation.checks.filter((c) => c.items.length > 0).length;
  const peak = Math.max(1, ...usage.days.map((d) => d.visits));
  const recent = usage.days.slice(-14);

  return (
    <div className="mt-6 space-y-8">
      <section aria-labelledby="sit">
        <h2 id="sit" className="text-lg font-semibold">
          Situação do cadastro
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          {attention === 0
            ? "Tudo em ordem."
            : `${attention} ${attention === 1 ? "ponto pede" : "pontos pedem"} atenção.`}{" "}
          Gerado em {dateTime.format(situation.generatedAt)}.
        </p>
        <ul className="mt-3 space-y-2">
          {situation.checks.map((check) => (
            <li key={check.key} className="rounded-lg bg-slate-800 p-3 text-sm">
              <p className="flex items-center gap-2 font-semibold">
                <span
                  className={`rounded px-2 py-0.5 text-xs ${
                    check.items.length === 0
                      ? "bg-emerald-900 text-emerald-200"
                      : "bg-amber-900 text-amber-200"
                  }`}
                >
                  {check.items.length === 0 ? "OK" : `Atenção (${check.items.length})`}
                </span>
                {check.title}
              </p>
              {check.items.length > 0 && (
                <>
                  <p className="mt-1 text-xs text-slate-400">{check.help}</p>
                  <ul className="mt-2 list-disc space-y-0.5 pl-5 text-slate-300">
                    {check.items.slice(0, MAX_ITEMS).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                    {check.items.length > MAX_ITEMS && (
                      <li>e mais {check.items.length - MAX_ITEMS}…</li>
                    )}
                  </ul>
                </>
              )}
            </li>
          ))}
        </ul>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- download de arquivo, não é página */}
        <a
          href="/api/admin/export/relatorio-situacao"
          className="mt-3 inline-flex min-h-11 items-center rounded bg-slate-800 px-4 text-sm text-blue-300"
        >
          Baixar relatório de situação (CSV)
        </a>
      </section>

      <section aria-labelledby="uso">
        <h2 id="uso" className="text-lg font-semibold">
          Uso do app (últimos 30 dias)
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Totais anônimos somados por dia. Não há dado de pessoas: só
          contagens. Os números são indicativos (um acesso por aba aberta).
        </p>
        <ul className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <li className="rounded-lg bg-slate-800 p-3">
            <p className="text-xs text-slate-400">Acessos</p>
            <p className="text-2xl font-bold tabular-nums">{usage.totals.visits}</p>
          </li>
          <li className="rounded-lg bg-slate-800 p-3">
            <p className="text-xs text-slate-400">Pontos escolhidos</p>
            <p className="text-2xl font-bold tabular-nums">{usage.totals.stops}</p>
          </li>
          <li className="rounded-lg bg-slate-800 p-3">
            <p className="text-xs text-slate-400">QR lidos</p>
            <p className="text-2xl font-bold tabular-nums">{usage.totals.qr}</p>
          </li>
        </ul>

        <h3 className="mt-5 text-sm font-semibold">Acessos por dia (últimos 14)</h3>
        <ul className="mt-2 space-y-1 text-xs">
          {recent.map((d) => (
            <li key={d.day} className="flex items-center gap-2">
              <span className="w-12 text-slate-400">{dayLabel(d.day)}</span>
              <span
                className="h-3 rounded bg-blue-500"
                style={{ width: `${(d.visits / peak) * 100}%`, minWidth: d.visits ? 4 : 0 }}
                aria-hidden="true"
              />
              <span className="tabular-nums">{d.visits}</span>
            </li>
          ))}
        </ul>

        <h3 className="mt-5 text-sm font-semibold">Pontos mais consultados</h3>
        {usage.topStops.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">Ainda sem dados.</p>
        ) : (
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {usage.topStops.slice(0, 10).map((s) => (
              <li key={s.stopId}>
                {s.name}: {s.total}{" "}
                <span className="text-xs text-slate-400">
                  ({s.stop} escolhas, {s.qr} QR)
                </span>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- download de arquivo */}
          <a
            href="/api/admin/export/uso"
            className="inline-flex min-h-11 items-center rounded bg-slate-800 px-4 text-sm text-blue-300"
          >
            Baixar uso por dia (CSV)
          </a>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- download de arquivo */}
          <a
            href="/api/admin/export/pontos-mais-consultados"
            className="inline-flex min-h-11 items-center rounded bg-slate-800 px-4 text-sm text-blue-300"
          >
            Baixar pontos mais consultados (CSV)
          </a>
        </div>
      </section>
    </div>
  );
}

export default function ReportsPage() {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-28 text-white sm:p-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold">Relatórios</h1>
        <Suspense fallback={<div className="mt-6 h-72 animate-pulse rounded-lg bg-slate-800" />}>
          <Gate />
        </Suspense>
      </div>
    </main>
  );
}
