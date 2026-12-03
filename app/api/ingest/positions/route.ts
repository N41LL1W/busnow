import { createHash, timingSafeEqual } from "node:crypto";
import { connection, NextResponse } from "next/server";
import { evaluateMessages, writeLog } from "@/lib/ingest";

const MAX_MESSAGES = 200;
const MAX_BODY_BYTES = 256 * 1024;

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

// Compara a chave sem revelar, pelo tempo de resposta, quantas letras acertou
function keyIsValid(request: Request, expected: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ")
    ? header.slice(7).trim()
    : (request.headers.get("x-api-key") ?? "").trim();
  if (!given) return false;
  return timingSafeEqual(digest(given), digest(expected));
}

// Recebe posições de veículos enviadas pela empresa de ônibus.
// Corpo: { "messages": [ { messageId, vehicleId, latitude, longitude,
//   speedKmh?, heading?, timestamp } ] }  (até 200 por pedido)
export async function POST(request: Request) {
  await connection();

  const expected = process.env.INGEST_API_KEY?.trim();
  if (!expected) {
    return NextResponse.json(
      { error: "Integração não configurada neste ambiente." },
      { status: 503 }
    );
  }
  if (!keyIsValid(request, expected)) {
    return NextResponse.json({ error: "Chave de acesso inválida." }, { status: 401 });
  }

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Corpo grande demais." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const messages =
    body !== null && typeof body === "object"
      ? (body as { messages?: unknown }).messages
      : undefined;
  if (!Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json(
      { error: 'Envie { "messages": [ ... ] } com pelo menos uma mensagem.' },
      { status: 400 }
    );
  }
  if (messages.length > MAX_MESSAGES) {
    return NextResponse.json(
      { error: `No máximo ${MAX_MESSAGES} mensagens por pedido.` },
      { status: 400 }
    );
  }

  try {
    const outcomes = await evaluateMessages(messages);
    await writeLog(messages, outcomes);

    const count = (status: string) =>
      outcomes.filter((outcome) => outcome.status === status).length;

    return NextResponse.json({
      received: messages.length,
      accepted: count("accepted"),
      duplicates: count("duplicate"),
      ignored: count("ignored"),
      rejected: count("rejected"),
      results: outcomes.map((outcome, index) => ({
        index,
        messageId: outcome.messageId ?? null,
        status: outcome.status,
        reason: outcome.reason ?? null,
      })),
    });
  } catch (error) {
    console.error("Erro na integração de posições:", error);
    return NextResponse.json(
      { error: "Não foi possível processar as mensagens agora." },
      { status: 500 }
    );
  }
}
