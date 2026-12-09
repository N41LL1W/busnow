import { connection, NextResponse } from "next/server";
import { cached } from "@/lib/external-cache";
import {
  fetchExternalJson,
  readSavedApiKey,
  readSource,
} from "@/lib/external-source";
import {
  isSafeId,
  normalizeMbtaShapes,
  normalizeMbtaStops,
} from "@/lib/external-source-rules";

// Trajeto (desenho) e pontos de uma linha, com cache de 10 min
export async function GET(request: Request) {
  await connection();
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!isSafeId(id))
    return NextResponse.json({ error: "Linha inválida." }, { status: 400 });

  const source = await readSource();
  if (!source.active)
    return NextResponse.json(
      { error: "A fonte externa está desativada no painel." },
      { status: 404 },
    );

  const result = await cached(
    `detalhe:${source.baseUrl}:${id}`,
    10 * 60_000,
    async () => {
      const key = await readSavedApiKey();
      const [shapes, stops] = await Promise.all([
        fetchExternalJson(
          source.baseUrl,
          "/shapes",
          { "filter[route]": id },
          key,
        ),
        fetchExternalJson(
          source.baseUrl,
          "/stops",
          { "filter[route]": id, "page[limit]": "300" },
          key,
        ),
      ]);
      if (!shapes.ok && !stops.ok)
        return { ok: false as const, error: stops.error };
      return {
        ok: true as const,
        shapes: shapes.ok ? normalizeMbtaShapes(shapes.payload) : [],
        stops: stops.ok ? normalizeMbtaStops(stops.payload) : [],
      };
    },
  );
  if (!result.ok)
    return NextResponse.json({ error: result.error }, { status: 502 });
  return NextResponse.json(
    { shapes: result.shapes, stops: result.stops },
    { headers: { "Cache-Control": "no-store" } },
  );
}
