import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { can } from "@/lib/permissions";
import { ImportForm } from "./import-form";

const EXPORTS = [
  { kind: "linhas", label: "Linhas" },
  { kind: "paradas", label: "Paradas e trajeto" },
  { kind: "horarios", label: "Horários de saída" },
  { kind: "operadoras", label: "Operadoras e contratos" },
  { kind: "tarifas", label: "Tarifas (histórico)" },
  { kind: "ocorrencias", label: "Ocorrências" },
  { kind: "relatorio-situacao", label: "Relatório de situação" },
  { kind: "uso", label: "Uso do app por dia (90 dias)" },
  { kind: "pontos-mais-consultados", label: "Pontos mais consultados (90 dias)" },
  { kind: "atividades", label: "Atividades do painel (até 10.000)" },
];

async function Gate() {
  const admin = await requireAdmin("data.export");
  const exports = EXPORTS.filter(
    (item) => item.kind !== "atividades" || can(admin.role, "audit.view")
  );
  const canImport = can(admin.role, "content.write");

  return (
    <div className="mt-6 space-y-8">
      <section aria-labelledby="exp">
        <h2 id="exp" className="text-lg font-semibold">
          Exportar (CSV)
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Arquivos para abrir no Excel. Cada exportação fica registrada em
          Atividades.
        </p>
        <ul className="mt-3 space-y-2">
          {exports.map((item) => (
            <li key={item.kind}>
              <a
                href={`/api/admin/export/${item.kind}`}
                className="inline-flex min-h-11 items-center rounded bg-slate-800 px-4 text-sm text-blue-300"
              >
                Baixar {item.label}
              </a>
            </li>
          ))}
        </ul>
      </section>

      {canImport && (
      <section aria-labelledby="imp">
        <h2 id="imp" className="text-lg font-semibold">
          Importar horários (CSV)
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          O arquivo precisa ter as colunas <code>linha;tipo_dia;saida</code>{" "}
          (o mesmo formato da exportação de horários). Tipos de dia:{" "}
          <code>weekday</code>, <code>saturday</code>, <code>sunday</code>.
          Primeiro o sistema só confere o arquivo e mostra o que mudaria; só
          grava quando você confirmar. Se houver qualquer erro, nada é alterado.
        </p>
        <ImportForm />
      </section>
      )}

      <section aria-labelledby="bkp">
        <h2 id="bkp" className="text-lg font-semibold">
          Backup e restauração
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          O backup completo é feito pelo computador do responsável técnico, com
          o comando <code>npm run backup</code>, e a restauração com{" "}
          <code>npm run restore -- arquivo.json --confirmar</code>. O passo a
          passo está em <code>docs/backup.md</code>. Além disso, o banco Neon
          mantém um histórico de restauração pelo próprio provedor.
        </p>
      </section>
    </div>
  );
}

export default function DataPage() {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-28 text-white sm:p-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold">Dados</h1>
        <p className="mt-1 text-sm text-slate-400">
          Exportação, importação e backup das informações do serviço.
        </p>
        <Suspense
          fallback={<div className="mt-6 h-72 animate-pulse rounded-lg bg-slate-800" />}
        >
          <Gate />
        </Suspense>
      </div>
    </main>
  );
}
