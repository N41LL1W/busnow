import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/auth";
import { recordUsage } from "@/lib/usage";

const bodySchema = z.object({
  kind: z.enum(["visit", "stop", "qr"]),
  stopId: z.number().int().positive().optional(),
});

// Contador anônimo de uso. Não lê nem guarda IP, cookie ou aparelho.
export async function POST(request: Request) {
  await connection();

  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Origem não permitida." }, { status: 403 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success || (parsed.data.kind !== "visit" && !parsed.data.stopId)) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  try {
    const ok = await recordUsage(parsed.data.kind, parsed.data.stopId ?? 0);
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  } catch (error) {
    console.error("Erro ao contar uso:", error);
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}
