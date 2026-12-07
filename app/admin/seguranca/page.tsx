import Link from "next/link";
import { eq } from "drizzle-orm";
import { Suspense } from "react";
import { db } from "@/db";
import { admins } from "@/db/auth-schema";
import { requireAdmin } from "@/lib/admin-guard";
import { countUnusedRecoveryCodes, twoFactorConfigured } from "@/lib/two-factor";
import { SecurityManager } from "./security-manager";

async function Gate() {
  const admin = await requireAdmin();
  const [row] = await db
    .select({ enabledAt: admins.totpEnabledAt })
    .from(admins)
    .where(eq(admins.id, admin.id))
    .limit(1);
  const enabled = Boolean(row?.enabledAt);
  const unusedCodes = enabled ? await countUnusedRecoveryCodes(admin.id) : 0;

  return <SecurityManager enabled={enabled} configured={twoFactorConfigured()} unusedCodes={unusedCodes} />;
}

export default function SecurityPage() {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-28 text-white sm:p-8">
      <div className="mx-auto max-w-lg">
        <h1 className="text-2xl font-bold">Segurança da conta</h1>
        <p className="mt-1 text-sm text-slate-400">
          Verificação em duas etapas: protege o painel mesmo que a senha vaze.
        </p>
        <div className="mt-6">
          <Suspense fallback={<div className="h-48 animate-pulse rounded-lg bg-slate-800" />}>
            <Gate />
          </Suspense>
        </div>
        <Link href="/admin" className="mt-6 inline-block text-sm text-blue-300">
          ← Voltar
        </Link>
      </div>
    </main>
  );
}
