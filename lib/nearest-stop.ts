import { distanceMeters, type Point } from "@/lib/geo";

export type NearStop = { id: number; name: string; meters: number };

// Do mais perto para o mais longe. Uma parada que está em mais de uma linha
// aparece uma vez só. Roda no aparelho: não usa servidor nem rede.
export function findNearestStops(
  origin: Point,
  stops: { id: number; name: string; latitude: number; longitude: number }[],
  count = 3
): NearStop[] {
  const seen = new Set<number>();
  const result: NearStop[] = [];

  for (const stop of stops) {
    if (seen.has(stop.id)) continue;
    seen.add(stop.id);
    result.push({
      id: stop.id,
      name: stop.name,
      meters: Math.round(distanceMeters(origin, stop)),
    });
  }

  return result.sort((a, b) => a.meters - b.meters).slice(0, count);
}

// "230 m" ou "1,4 km"
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(Math.round(meters / 100) / 10).toFixed(1).replace(".", ",")} km`;
}
