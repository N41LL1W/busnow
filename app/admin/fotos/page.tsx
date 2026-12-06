import { asc, eq } from "drizzle-orm";
import { Suspense } from "react";
import { db } from "@/db";
import { stops } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-guard";
import { getAttachmentItems, storageConfigured } from "@/lib/attachments";
import { AttachmentPanel } from "../anexos/attachment-panel";

async function Gate() {
  await requireAdmin("content.write");
  const rows = await db
    .select({ id: stops.id, name: stops.name })
    .from(stops)
    .where(eq(stops.kind, "stop"))
    .orderBy(asc(stops.name));
  const photos = await getAttachmentItems("stop", rows.map((r) => r.id));

  return (
    <>
      {!storageConfigured() && (
        <p role="alert" className="mt-4 rounded bg-amber-900 p-3 text-sm text-amber-100">
          O armazenamento de arquivos ainda não está configurado (falta a variável
          BLOB_READ_WRITE_TOKEN). Os envios vão falhar até configurar.
        </p>
      )}
      <ul className="mt-6 space-y-3">
        {rows.map((stop) => (
          <li key={stop.id} className="rounded-lg bg-slate-800 p-4">
            <p className="mb-2 font-semibold">{stop.name}</p>
            <AttachmentPanel
              ownerType="stop"
              ownerId={stop.id}
              items={photos.get(stop.id) ?? []}
              accept="image/jpeg,image/png,image/webp"
              hint="JPG, PNG ou WEBP, até 4 MB. A foto fica pública na página do ponto: não use fotos em que pessoas possam ser identificadas."
            />
          </li>
        ))}
        {rows.length === 0 && <li className="text-sm text-slate-400">Nenhum ponto cadastrado.</li>}
      </ul>
    </>
  );
}

export default function PhotosPage() {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-28 text-white sm:p-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold">Fotos dos pontos</h1>
        <p className="mt-1 text-sm text-slate-400">
          Uma foto por ponto ajuda o passageiro a reconhecer onde esperar.
        </p>
        <Suspense fallback={<div className="mt-6 h-72 animate-pulse rounded-lg bg-slate-800" />}>
          <Gate />
        </Suspense>
      </div>
    </main>
  );
}
