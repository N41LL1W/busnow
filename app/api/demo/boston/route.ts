import { connection, NextResponse } from "next/server";
import { cached } from "@/lib/external-cache";
import {
  fetchExternalVehicles,
  readSavedApiKey,
  readSource,
} from "@/lib/external-source";
import { parseRouteFilter } from "@/lib/external-source-rules";

// Posições reais da fonte externa (padrão: MBTA, Boston), só para demonstração.
// Nada aqui é gravado no banco nem aparece no mapa de Brodowski.
// Cache de 10 s: muitas pessoas na página não multiplicam as consultas.
// Opcional: ?route=66 mostra só os ônibus dessa linha.
export async function GET(request: Request) {
  await connection();

  const source = await readSource();
  if (!source.active) {
    return NextResponse.json(
      { error: "A fonte externa está desativada no painel." },
      { status: 404 },
    );
  }

  const requested = new URL(request.url).searchParams.get("route") ?? "";
  const parsed = parseRouteFilter(requested);
  if (!parsed.ok)
    return NextResponse.json({ error: "Linha inválida." }, { status: 400 });
  const routeFilter =
    parsed.routes.length > 0
      ? parsed.routes.slice(0, 1).join(",")
      : source.routeFilter;

  const result = await cached(
    `veiculos:${source.baseUrl}:${routeFilter}:${source.vehicleLimit}`,
    10_000,
    async () =>
      fetchExternalVehicles(
        { ...source, routeFilter },
        await readSavedApiKey(),
      ),
  );
  if (!result.ok)
    return NextResponse.json({ error: result.error }, { status: 502 });

  return NextResponse.json(
    {
      source: source.name,
      fetchedAt: result.fetchedAt,
      vehicles: result.vehicles,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
