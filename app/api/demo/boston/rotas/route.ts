import { connection, NextResponse } from "next/server";
import { cached } from "@/lib/external-cache";
import {
  fetchExternalJson,
  readSavedApiKey,
  readSource,
} from "@/lib/external-source";
import { normalizeMbtaRoutes } from "@/lib/external-source-rules";

// Lista de linhas de ônibus da fonte externa (demonstração), com cache de 1 h
export async function GET() {
  await connection();
  const source = await readSource();
  if (!source.active)
    return NextResponse.json(
      { error: "A fonte externa está desativada no painel." },
      { status: 404 },
    );

  const result = await cached(
    `rotas:${source.baseUrl}`,
    60 * 60_000,
    async () =>
      fetchExternalJson(
        source.baseUrl,
        "/routes",
        { "filter[type]": "3" },
        await readSavedApiKey(),
      ),
  );
  if (!result.ok)
    return NextResponse.json({ error: result.error }, { status: 502 });
  return NextResponse.json(
    { routes: normalizeMbtaRoutes(result.payload) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
