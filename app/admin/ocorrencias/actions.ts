"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { incidents, lines } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-guard";
import { recordAudit } from "@/lib/audit";
import { deleteAttachmentsOf } from "@/lib/attachments";
import { INCIDENT_KINDS } from "@/lib/incidents";
import type { FormState } from "../form-state";

// datetime-local não tem fuso: interpretamos como horário de Brasília (-03:00)
function parseLocalDateTime(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00-03:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function createIncidentAction(
  _previous: FormState,
  formData: FormData
): Promise<FormState> {
  const admin = await requireAdmin("content.write");

  const kind = String(formData.get("kind") ?? "");
  if (!(kind in INCIDENT_KINDS)) return { error: "Escolha o tipo da ocorrência." };

  const occurredAt = parseLocalDateTime(String(formData.get("occurredAt") ?? ""));
  if (!occurredAt) return { error: "Data e hora inválidas." };
  if (occurredAt.getTime() > Date.now() + 5 * 60 * 1000) {
    return { error: "A ocorrência não pode estar no futuro." };
  }

  const description = String(formData.get("description") ?? "").trim();
  if (description.length < 5 || description.length > 1000) {
    return { error: "A descrição precisa ter de 5 a 1000 caracteres." };
  }

  const lineRaw = String(formData.get("lineId") ?? "");
  const lineId = lineRaw === "" ? null : Number(lineRaw);
  if (lineId !== null) {
    if (!Number.isInteger(lineId) || lineId <= 0) return { error: "Linha inválida." };
    const [line] = await db.select({ id: lines.id }).from(lines).where(eq(lines.id, lineId)).limit(1);
    if (!line) return { error: "Linha não encontrada." };
  }

  const vehicle = String(formData.get("vehicleCode") ?? "").trim().slice(0, 30);

  await db.insert(incidents).values({
    occurredAt,
    kind: kind as keyof typeof INCIDENT_KINDS,
    lineId,
    vehicleCode: vehicle === "" ? null : vehicle,
    description,
    createdBy: admin.email,
  });

  revalidatePath("/admin/ocorrencias");
  await recordAudit(admin, "incident.create", `Ocorrência registrada: ${INCIDENT_KINDS[kind as keyof typeof INCIDENT_KINDS]}`, {
    lineId,
  });
  return { ok: true };
}

export async function resolveIncidentAction(formData: FormData) {
  const admin = await requireAdmin("content.write");
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  const resolution = String(formData.get("resolution") ?? "").trim().slice(0, 500);

  await db
    .update(incidents)
    .set({ resolvedAt: new Date(), resolution: resolution === "" ? null : resolution })
    .where(eq(incidents.id, id));
  revalidatePath("/admin/ocorrencias");
  await recordAudit(admin, "incident.resolve", `Ocorrência #${id} resolvida`);
}

export async function deleteIncidentAction(formData: FormData) {
  const admin = await requireAdmin("content.write");
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  await db.delete(incidents).where(eq(incidents.id, id));
  await deleteAttachmentsOf("incident", id);
  revalidatePath("/admin/ocorrencias");
  await recordAudit(admin, "incident.delete", `Ocorrência #${id} excluída`);
}
