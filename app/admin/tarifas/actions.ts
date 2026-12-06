"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { fares, lines } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-guard";
import { recordAudit } from "@/lib/audit";
import { brDate, isRealDate, optionalDate } from "@/lib/date-input";
import {
  FARE_LABELS,
  formatMoney,
  isFareKind,
  parseMoneyToCents,
  rangesOverlap,
} from "@/lib/fares-rules";
import type { FormState } from "../form-state";

export async function createFareAction(
  _previous: FormState,
  formData: FormData
): Promise<FormState> {
  const admin = await requireAdmin("content.write");

  const lineRaw = String(formData.get("lineId") ?? "");
  const kind = String(formData.get("kind") ?? "");
  const cents = parseMoneyToCents(String(formData.get("amount") ?? ""));
  const startsOn = String(formData.get("startsOn") ?? "");
  const endsOn = optionalDate(String(formData.get("endsOn") ?? ""));

  if (!isFareKind(kind)) return { error: "Escolha o tipo da tarifa." };
  if (cents === null) {
    return { error: "Valor inválido. Use o formato 4,50 (ou 0 para gratuidade)." };
  }
  if (!isRealDate(startsOn)) return { error: "Informe a data de início." };
  if (endsOn === undefined) return { error: "A data de fim é inválida." };
  if (endsOn !== null && endsOn < startsOn) {
    return { error: "A data de fim não pode ser antes do início." };
  }

  let lineId: number | null = null;
  let scope = "todas as linhas";
  if (lineRaw !== "") {
    lineId = Number(lineRaw);
    const [line] = Number.isInteger(lineId) && lineId > 0
      ? await db.select({ code: lines.code }).from(lines).where(eq(lines.id, lineId)).limit(1)
      : [];
    if (!line) return { error: "Linha não encontrada." };
    scope = `linha ${line.code}`;
  }

  // Não pode haver duas tarifas do mesmo tipo valendo ao mesmo tempo no
  // mesmo alcance (a mesma linha, ou "todas as linhas")
  const existing = await db
    .select({ startsOn: fares.startsOn, endsOn: fares.endsOn })
    .from(fares)
    .where(
      and(
        eq(fares.kind, kind),
        lineId === null ? isNull(fares.lineId) : eq(fares.lineId, lineId)
      )
    );
  const clash = existing.find((row) => rangesOverlap(startsOn, endsOn, row.startsOn, row.endsOn));
  if (clash) {
    return {
      error: `Já existe uma tarifa ${FARE_LABELS[kind].toLowerCase()} para ${scope} no período a partir de ${brDate(clash.startsOn)}${clash.endsOn ? ` até ${brDate(clash.endsOn)}` : " (sem fim)"}. Encerre aquela antes (exclua e cadastre de novo) ou ajuste as datas.`,
    };
  }

  await db.insert(fares).values({ lineId, kind, amountCents: cents, startsOn, endsOn });
  revalidatePath("/horarios");
  revalidatePath("/admin/tarifas");
  await recordAudit(
    admin,
    "fare.create",
    `Tarifa ${FARE_LABELS[kind].toLowerCase()} de ${formatMoney(cents)} para ${scope} a partir de ${brDate(startsOn)}`,
    { lineId, kind, cents, startsOn, endsOn }
  );
  return { ok: true };
}

export async function deleteFareAction(formData: FormData) {
  const admin = await requireAdmin("content.write");
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;

  const [removed] = await db
    .delete(fares)
    .where(eq(fares.id, id))
    .returning({ kind: fares.kind, cents: fares.amountCents, startsOn: fares.startsOn });
  revalidatePath("/horarios");
  revalidatePath("/admin/tarifas");
  if (removed) {
    await recordAudit(
      admin,
      "fare.delete",
      `Tarifa ${FARE_LABELS[removed.kind].toLowerCase()} de ${formatMoney(removed.cents)} (início ${brDate(removed.startsOn)}) excluída`
    );
  }
}
