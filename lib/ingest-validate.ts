import { z } from "zod";

// Formato de UMA mensagem de posição enviada pela empresa de ônibus
export const incomingMessageSchema = z.object({
  messageId: z.string().trim().min(1).max(100),
  vehicleId: z.string().trim().min(1).max(50),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  speedKmh: z.number().min(0).max(200).optional(),
  heading: z.number().min(0).max(360).optional(),
  timestamp: z.string().min(10).max(40),
});

export type IncomingMessage = z.infer<typeof incomingMessageSchema> & {
  sentAt: Date;
};

export const MAX_AGE_MS = 24 * 60 * 60 * 1000; // leitura mais velha que isso: rejeitada
export const MAX_FUTURE_MS = 5 * 60 * 1000; // relógio adiantado além disso: rejeitada

export type Validation =
  | { ok: true; message: IncomingMessage }
  | { ok: false; reason: string; messageId?: string; vehicleId?: string };

// Função pura (sem banco): confere formato, coordenadas e horário
export function validateMessage(raw: unknown, now: Date): Validation {
  const obj =
    raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const messageId = typeof obj.messageId === "string" ? obj.messageId.slice(0, 100) : undefined;
  const vehicleId = typeof obj.vehicleId === "string" ? obj.vehicleId.slice(0, 50) : undefined;

  const parsed = incomingMessageSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path.join(".") || "mensagem";
    return { ok: false, reason: `Campo "${field}" inválido: ${issue.message}`, messageId, vehicleId };
  }

  const sentAt = new Date(parsed.data.timestamp);
  if (Number.isNaN(sentAt.getTime())) {
    return { ok: false, reason: "timestamp não é uma data válida (use ISO 8601)", messageId, vehicleId };
  }
  const diff = sentAt.getTime() - now.getTime();
  if (diff > MAX_FUTURE_MS) {
    return { ok: false, reason: "timestamp está no futuro", messageId, vehicleId };
  }
  if (-diff > MAX_AGE_MS) {
    return { ok: false, reason: "leitura com mais de 24 horas", messageId, vehicleId };
  }

  return { ok: true, message: { ...parsed.data, sentAt } };
}
