import { asc } from "drizzle-orm";
import { Suspense } from "react";
import { db } from "@/db";
import { admins } from "@/db/auth-schema";
import { requireAdmin } from "@/lib/admin-guard";
import { ROLES } from "@/lib/permissions";

const formatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

async function Gate() {
  await requireAdmin("users.view");

  // Nunca selecionamos a senha: a tela só precisa de quem é e que perfil tem
  const rows = await db
    .select({
      id: admins.id,
      name: admins.name,
      email: admins.email,
      role: admins.role,
      active: admins.active,
      lastLoginAt: admins.lastLoginAt,
    })
    .from(admins)
    .orderBy(asc(admins.id));

  return (
    <>
      <ul className="mt-6 space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="rounded-lg bg-slate-800 p-4 text-sm">
            <p className="font-semibold">
              {row.name}{" "}
              <span className="rounded bg-slate-700 px-2 py-0.5 text-xs font-normal">
                {ROLES[row.role]}
              </span>
              {!row.active && (
                <span className="ml-2 text-xs text-red-300">desativado</span>
              )}
            </p>
            <p className="text-slate-400">{row.email}</p>
            <p className="text-xs text-slate-500">
              Último acesso:{" "}
              {row.lastLoginAt ? formatter.format(row.lastLoginAt) : "nunca"}
            </p>
          </li>
        ))}
      </ul>
      <section className="mt-6 rounded-lg bg-slate-800 p-4 text-sm text-slate-300">
        <h2 className="font-semibold text-white">Perfis</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <strong>Administrador:</strong> tudo, inclusive aparência e lista de
            usuários.
          </li>
          <li>
            <strong>Editor:</strong> linhas, paradas, horários, feriados, avisos
            e importação. Não vê as atividades nem muda a aparência.
          </li>
          <li>
            <strong>Auditor:</strong> só leitura: atividades do painel e
            exportações. Não altera nada.
          </li>
        </ul>
        <p className="mt-3 text-slate-400">
          Criar usuários e trocar perfis: no computador do responsável, com{" "}
          <code>npm run admin -- create e-mail Nome</code> (nasce como
          administrador) e depois{" "}
          <code>npm run admin -- role e-mail editor</code> (ou auditor).
        </p>
      </section>
    </>
  );
}

export default function UsersPage() {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-12 text-white sm:p-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold">Usuários e perfis</h1>
        <Suspense fallback={<div className="mt-6 h-48 animate-pulse rounded-lg bg-slate-800" />}>
          <Gate />
        </Suspense>
      </div>
    </main>
  );
}
