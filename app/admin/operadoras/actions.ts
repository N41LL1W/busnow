"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { lines, operators } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-guard";
import { recordAudit } from "@/lib/audit";
import { deleteAttachmentsOf } from "@/lib/attachments";
import { brDate, optionalDate } from "@/lib/date-input";
import { normalizeCnpj } from "@/lib/cnpj";
import type { FormState } from "../form-state";

function text(formData: FormData, key: string, max: number): string | null {
  const value = String(formData.get(key) ?? "").trim();
  return value === "" ? null : value.slice(0, max);
}

// Cria (sem id) ou atualiza (com id) uma operadora
export async function saveOperatorAction(
  _previous: FormState,
  formData: FormData
): Promise<FormState> {
  const admin = await requireAdmin("content.write");

  const idRaw = String(formData.get("id") ?? "");
  const id = idRaw === "" ? null : Number(idRaw);
  if (id !== null && (!Number.isInteger(id) || id <= 0)) return { error: "Operadora inválida." };

  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 100) {
    return { error: "O nome precisa ter de 2 a 100 caracteres." };
  }

  const cnpjRaw = String(formData.get("cnpj") ?? "").trim();
  const cnpj = cnpjRaw === "" ? null : normalizeCnpj(cnpjRaw);
  if (cnpjRaw !== "" && cnpj === null) return { error: "CNPJ inválido. Confira os 14 números." };

  const email = text(formData, "contactEmail", 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "E-mail de contato inválido." };
  }

  const contractStart = optionalDate(String(formData.get("contractStart") ?? ""));
  const contractEnd = optionalDate(String(formData.get("contractEnd") ?? ""));
  if (contractStart === undefined || contractEnd === undefined) {
    return { error: "Alguma data do contrato é inválida." };
  }
  if (contractStart && contractEnd && contractEnd < contractStart) {
    return { error: "O fim do contrato não pode ser antes do início." };
  }

  const values = {
    name,
    cnpj,
    contactName: text(formData, "contactName", 100),
    contactPhone: text(formData, "contactPhone", 40),
    contactEmail: email,
    contractNumber: text(formData, "contractNumber", 60),
    contractStart,
    contractEnd,
    notes: text(formData, "notes", 500),
  };

  if (id === null) {
    await db.insert(operators).values(values);
  } else {
    await db.update(operators).set(values).where(eq(operators.id, id));
  }

  revalidatePath("/admin/operadoras");
  await recordAudit(
    admin,
    id === null ? "operator.create" : "operator.update",
    `Operadora ${id === null ? "cadastrada" : "atualizada"}: ${name}`,
    { cnpj, contractEnd }
  );
  return { ok: true };
}

export async function deleteOperatorAction(formData: FormData) {
  const admin = await requireAdmin("content.write");
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;

  // As linhas dela ficam sem operadora (a ligação é "set null")
  const [removed] = await db
    .delete(operators)
    .where(eq(operators.id, id))
    .returning({ name: operators.name });
  await deleteAttachmentsOf("operator", id);
  revalidatePath("/admin/operadoras");
  if (removed) {
    await recordAudit(admin, "operator.delete", `Operadora excluída: ${removed.name}`);
  }
}

// Operadora e período de vigência de uma linha
export async function saveLineRulesAction(
  _previous: FormState,
  formData: FormData
): Promise<FormState> {
  const admin = await requireAdmin("content.write");

  const lineId = Number(formData.get("lineId"));
  if (!Number.isInteger(lineId) || lineId <= 0) return { error: "Linha inválida." };

  const operatorRaw = String(formData.get("operatorId") ?? "");
  const operatorId = operatorRaw === "" ? null : Number(operatorRaw);
  if (operatorId !== null && (!Number.isInteger(operatorId) || operatorId <= 0)) {
    return { error: "Operadora inválida." };
  }

  const startsOn = optionalDate(String(formData.get("startsOn") ?? ""));
  const endsOn = optionalDate(String(formData.get("endsOn") ?? ""));
  if (startsOn === undefined || endsOn === undefined) return { error: "Alguma data é inválida." };
  if (startsOn && endsOn && endsOn < startsOn) {
    return { error: "O fim da vigência não pode ser antes do início." };
  }

  const [line] = await db.select({ code: lines.code }).from(lines).where(eq(lines.id, lineId)).limit(1);
  if (!line) return { error: "Linha não encontrada." };

  await db.update(lines).set({ operatorId, startsOn, endsOn }).where(eq(lines.id, lineId));

  revalidatePath("/", "layout");
  await recordAudit(
    admin,
    "line.validity",
    `Linha ${line.code}: vigência ${startsOn ? brDate(startsOn) : "sem início"} a ${endsOn ? brDate(endsOn) : "sem fim"}`,
    { operatorId, startsOn, endsOn }
  );
  return { ok: true };
}
