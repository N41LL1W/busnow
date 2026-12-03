import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { landingPath, ROLES } from "@/lib/permissions";

async function Gate() {
  const admin = await requireAdmin();
  return (
    <div className="mt-6 rounded-lg bg-slate-800 p-5">
      <p>
        O seu perfil ({ROLES[admin.role]}) não tem permissão para abrir esta
        tela. Se precisar dela, peça ao administrador do sistema.
      </p>
      <Link
        href={landingPath(admin.role)}
        className="mt-4 inline-flex min-h-11 items-center rounded bg-blue-600 px-4 text-sm font-semibold text-white"
      >
        Ir para a minha tela inicial
      </Link>
    </div>
  );
}

export default function NoPermissionPage() {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-28 text-white sm:p-8">
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-bold">Sem permissão</h1>
        <Suspense fallback={null}>
          <Gate />
        </Suspense>
      </div>
    </main>
  );
}
