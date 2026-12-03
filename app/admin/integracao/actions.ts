"use server";

import { lt } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { acceptedMessages, ingestLog } from "@/db/ingest-schema";
import { requireAdmin } from "@/lib/admin-guard";
import { recordAudit } from "@/lib/audit";
import { reprocessRejected } from "@/lib/ingest";

export async function reprocessAction() {
  const admin = await requireAdmin("settings.write");
  const result = await reprocessRejected();

  await recordAudit(
    admin,
    "integration.reprocess",
    `Reprocessamento: ${result.tried} tentadas, ${result.recovered} recuperadas, ${result.stillRejected} ainda rejeitadas`,
    result
  );
  revalidatePath("/admin/integracao");
  redirect(
    `/admin/integracao?msg=${encodeURIComponent(
      result.tried === 0
        ? "Não há mensagens rejeitadas para reprocessar."
        : `Reprocessadas ${result.tried}: ${result.recovered} recuperadas, ${result.stillRejected} continuam rejeitadas.`
    )}`
  );
}

// Limpeza: o log fica 30 dias; os identificadores aceitos, 3 dias (leituras
// com mais de 24 horas já são rejeitadas, então não há risco de repetição)
export async function pruneAction() {
  const admin = await requireAdmin("settings.write");
  const logLimit = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const idLimit = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

  const removedLog = await db
    .delete(ingestLog)
    .where(lt(ingestLog.receivedAt, logLimit))
    .returning({ id: ingestLog.id });
  const removedIds = await db
    .delete(acceptedMessages)
    .where(lt(acceptedMessages.acceptedAt, idLimit))
    .returning({ id: acceptedMessages.messageId });

  await recordAudit(
    admin,
    "integration.prune",
    `Limpeza da integração: ${removedLog.length} registros e ${removedIds.length} identificadores antigos`
  );
  revalidatePath("/admin/integracao");
  redirect(
    `/admin/integracao?msg=${encodeURIComponent(
      `Limpeza feita: ${removedLog.length} registros de log e ${removedIds.length} identificadores removidos.`
    )}`
  );
}
