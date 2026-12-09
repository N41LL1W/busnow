import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { readSource } from "@/lib/external-source";
import { twoFactorConfigured } from "@/lib/two-factor";
import { SourceForm } from "./source-form";

async function Gate() {
  await requireAdmin("settings.write");
  const source = await readSource();
  return <SourceForm source={source} encryptionReady={twoFactorConfigured()} />;
}

export default function ExternalSourcesPage() {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-28 text-white sm:p-8">
      <Suspense fallback={null}>
        <Gate />
      </Suspense>
    </main>
  );
}
