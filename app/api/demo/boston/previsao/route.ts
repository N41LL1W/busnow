import { connection, NextResponse } from "next/server";
import { cached } from "@/lib/external-cache";
import {
  fetchExternalJson,
  readSavedApiKey,
  readSource,
} from "@/lib/external-source";
import {
  isSafeId,
  normalizeMbtaPredictions,
} from "@/lib/external-source-rules";

// Próximas chegadas de um ponto, com cache de 15 s
export async function GET(request: Request) {
  await connection();
  const stop = new URL(request.url).searchParams.get("stop") ?? "";
  if (!isSafeId(stop))
    return NextResponse.json({ error: "Ponto inválido." }, { status: 400 });

  const source = await readSource();
  if (!source.active)
    return NextResponse.json(
      { error: "A fonte externa está desativada no painel." },
      { status: 404 },
    );

  const result = await cached(
    `previsao:${source.baseUrl}:${stop}`,
    15_000,
    async () =>
      fetchExternalJson(
        source.baseUrl,
        "/predictions",
        { "filter[stop]": stop, "page[limit]": "20" },
        await readSavedApiKey(),
      ),
  );
  if (!result.ok)
    return NextResponse.json({ error: result.error }, { status: 502 });
  return NextResponse.json(
    { arrivals: normalizeMbtaPredictions(result.payload, new Date()) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
