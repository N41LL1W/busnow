import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  acceptedMessages,
  ingestLog,
  livePositions,
} from "@/db/ingest-schema";
import { lines, vehicles } from "@/db/schema";
import { validateMessage, type IncomingMessage } from "@/lib/ingest-validate";

export type IngestStatus = "accepted" | "rejected" | "duplicate" | "ignored";

export type Outcome = {
  status: IngestStatus;
  reason?: string;
  messageId?: string;
  vehicleId?: string;
  sentAt?: Date;
};

// Avalia e APLICA um lote de mensagens. Não grava o log: quem chama decide
// (a API cria linhas novas; o reprocessamento atualiza as que já existem).
// Passos: validar -> veículo cadastrado -> duplicado? -> mais nova que a
// atual? -> gravar (aceitas + posição atual) de uma vez, tudo ou nada.
export async function evaluateMessages(
  raws: unknown[],
  now: Date = new Date()
): Promise<Outcome[]> {
  const outcomes: Outcome[] = new Array(raws.length);
  const valid: { index: number; message: IncomingMessage }[] = [];

  raws.forEach((raw, index) => {
    const result = validateMessage(raw, now);
    if (result.ok) valid.push({ index, message: result.message });
    else
      outcomes[index] = {
        status: "rejected",
        reason: result.reason,
        messageId: result.messageId,
        vehicleId: result.vehicleId,
      };
  });

  if (valid.length > 0) {
    // 1) Veículos cadastrados e ativos, com a linha deles
    const vehicleIds = [...new Set(valid.map((v) => v.message.vehicleId))];
    const fleet = await db
      .select({
        externalId: vehicles.externalId,
        active: vehicles.active,
        lineCode: lines.code,
      })
      .from(vehicles)
      .leftJoin(lines, eq(vehicles.lineId, lines.id))
      .where(inArray(vehicles.externalId, vehicleIds));
    const fleetById = new Map(fleet.map((v) => [v.externalId, v] as const));

    const candidates: { index: number; message: IncomingMessage }[] = [];
    for (const item of valid) {
      const base = {
        messageId: item.message.messageId,
        vehicleId: item.message.vehicleId,
        sentAt: item.message.sentAt,
      };
      const vehicle = fleetById.get(item.message.vehicleId);
      if (!vehicle || !vehicle.active) {
        outcomes[item.index] = {
          ...base,
          status: "rejected",
          reason: `Veículo "${item.message.vehicleId}" não cadastrado ou inativo`,
        };
      } else if (!vehicle.lineCode) {
        outcomes[item.index] = {
          ...base,
          status: "rejected",
          reason: `Veículo "${item.message.vehicleId}" não está ligado a nenhuma linha`,
        };
      } else {
        candidates.push(item);
      }
    }

    if (candidates.length > 0) {
      // 2) Duplicados: já aceitos antes, ou repetidos dentro do próprio lote
      const ids = [...new Set(candidates.map((c) => c.message.messageId))];
      const already = await db
        .select({ id: acceptedMessages.messageId })
        .from(acceptedMessages)
        .where(inArray(acceptedMessages.messageId, ids));
      const known = new Set(already.map((row) => row.id));

      const fresh: { index: number; message: IncomingMessage }[] = [];
      for (const item of candidates) {
        const base = {
          messageId: item.message.messageId,
          vehicleId: item.message.vehicleId,
          sentAt: item.message.sentAt,
        };
        if (known.has(item.message.messageId)) {
          outcomes[item.index] = {
            ...base,
            status: "duplicate",
            reason: "messageId já aceito antes",
          };
        } else {
          known.add(item.message.messageId); // repetido dentro do lote
          fresh.push(item);
        }
      }

      // 3) Por veículo, só a leitura mais nova vira a posição atual
      const freshVehicleIds = [...new Set(fresh.map((f) => f.message.vehicleId))];
      const current = freshVehicleIds.length
        ? await db
            .select({ vehicleId: livePositions.vehicleId, sentAt: livePositions.sentAt })
            .from(livePositions)
            .where(inArray(livePositions.vehicleId, freshVehicleIds))
        : [];
      const currentAt = new Map(current.map((c) => [c.vehicleId, c.sentAt] as const));

      const newestByVehicle = new Map<string, { index: number; message: IncomingMessage }>();
      for (const item of fresh) {
        const best = newestByVehicle.get(item.message.vehicleId);
        if (!best || item.message.sentAt > best.message.sentAt) {
          newestByVehicle.set(item.message.vehicleId, item);
        }
      }

      const toApply: IncomingMessage[] = [];
      for (const item of fresh) {
        const base = {
          messageId: item.message.messageId,
          vehicleId: item.message.vehicleId,
          sentAt: item.message.sentAt,
        };
        const isNewestInBatch =
          newestByVehicle.get(item.message.vehicleId) === item;
        const existing = currentAt.get(item.message.vehicleId);
        if (isNewestInBatch && (!existing || item.message.sentAt > existing)) {
          outcomes[item.index] = { ...base, status: "accepted" };
          toApply.push(item.message);
        } else {
          outcomes[item.index] = {
            ...base,
            status: "ignored",
            reason: "Leitura mais antiga que a posição já registrada",
          };
        }
      }

      // 4) Grava tudo de uma vez: mensagens aceitas + posições atuais
      if (fresh.length > 0) {
        const statements = [
          db
            .insert(acceptedMessages)
            .values(fresh.map((f) => ({ messageId: f.message.messageId })))
            .onConflictDoNothing(),
        ];
        if (toApply.length > 0) {
          statements.push(
            db
              .insert(livePositions)
              .values(
                toApply.map((m) => ({
                  vehicleId: m.vehicleId,
                  latitude: m.latitude,
                  longitude: m.longitude,
                  speedKmh: m.speedKmh ?? 0,
                  heading: m.heading ?? 0,
                  sentAt: m.sentAt,
                  messageId: m.messageId,
                }))
              )
              .onConflictDoUpdate({
                target: livePositions.vehicleId,
                set: {
                  latitude: sql`excluded.latitude`,
                  longitude: sql`excluded.longitude`,
                  speedKmh: sql`excluded.speed_kmh`,
                  heading: sql`excluded.heading`,
                  sentAt: sql`excluded.sent_at`,
                  receivedAt: sql`now()`,
                  messageId: sql`excluded.message_id`,
                },
                setWhere: sql`${livePositions.sentAt} < excluded.sent_at`,
              }) as unknown as (typeof statements)[number]
          );
        }
        await db.batch(statements as [(typeof statements)[number], ...(typeof statements)[number][]]);
      }
    }
  }

  return outcomes;
}

// Grava no log uma linha por mensagem recebida
export async function writeLog(
  raws: unknown[],
  outcomes: Outcome[]
): Promise<void> {
  if (raws.length === 0) return;
  await db.insert(ingestLog).values(
    outcomes.map((outcome, index) => ({
      status: outcome.status,
      reason: outcome.reason ?? null,
      messageId: outcome.messageId ?? null,
      vehicleId: outcome.vehicleId ?? null,
      sentAt: outcome.sentAt ?? null,
      payload: raws[index] ?? null,
    }))
  );
}

const REPROCESS_LIMIT = 500;

// Tenta de novo as mensagens rejeitadas (por exemplo, depois de cadastrar o
// veículo que faltava). Usa o conteúdo original guardado no log. Como o
// messageId impede aplicar duas vezes, repetir é seguro.
export async function reprocessRejected(): Promise<{
  tried: number;
  recovered: number;
  stillRejected: number;
}> {
  const rows = await db
    .select({
      id: ingestLog.id,
      payload: ingestLog.payload,
      attempts: ingestLog.attempts,
    })
    .from(ingestLog)
    .where(eq(ingestLog.status, "rejected"))
    .orderBy(ingestLog.id)
    .limit(REPROCESS_LIMIT);

  if (rows.length === 0) return { tried: 0, recovered: 0, stillRejected: 0 };

  const outcomes = await evaluateMessages(rows.map((row) => row.payload));

  const updates = rows.map((row, index) =>
    db
      .update(ingestLog)
      .set({
        status: outcomes[index].status,
        reason: outcomes[index].reason ?? null,
        attempts: row.attempts + 1,
        reprocessedAt: new Date(),
      })
      .where(and(eq(ingestLog.id, row.id), eq(ingestLog.status, "rejected")))
  );

  const CHUNK = 100;
  for (let i = 0; i < updates.length; i += CHUNK) {
    await db.batch(
      updates.slice(i, i + CHUNK) as [(typeof updates)[number], ...(typeof updates)[number][]]
    );
  }

  const stillRejected = outcomes.filter((o) => o.status === "rejected").length;
  return {
    tried: rows.length,
    recovered: rows.length - stillRejected,
    stillRejected,
  };
}
