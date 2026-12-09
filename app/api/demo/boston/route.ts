import { connection, NextResponse } from "next/server";
import {
  fetchExternalVehicles,
  readSavedApiKey,
  readSource,
} from "@/lib/external-source";
import type { ExternalVehicle } from "@/lib/external-source-rules";

// Posições reais da fonte externa (padrão: MBTA, Boston), só para demonstração.
// Nada aqui é gravado no banco nem aparece no mapa de Brodowski.
// Cache de 10 s na memória: muitas pessoas na página não multiplicam as
// consultas à API de fora.
const CACHE_MS = 10_000;
let cache: {
  at: number;
  body: { source: string; fetchedAt: string; vehicles: ExternalVehicle[] };
} | null = null;

export async function GET() {
  await connection();

  const source = await readSource();
  if (!source.active) {
    return NextResponse.json(
      { error: "A fonte externa está desativada no painel." },
      { status: 404 },
    );
  }

  if (cache && Date.now() - cache.at < CACHE_MS) {
    return NextResponse.json(cache.body, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  const result = await fetchExternalVehicles(source, await readSavedApiKey());
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 502 });
  }

  const body = {
    source: source.name,
    fetchedAt: result.fetchedAt,
    vehicles: result.vehicles,
  };
  cache = { at: Date.now(), body };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
