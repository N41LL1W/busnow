import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { livePositions } from "@/db/ingest-schema";
import { lines, vehicles } from "@/db/schema";
import { lineInEffect } from "@/lib/queries";
import type { VehiclePosition } from "@/lib/schemas";

// Posição que não é atualizada há mais que isto some do mapa
// (veículo desligado ou sem sinal: melhor nada do que um ônibus fantasma)
const FRESH_SECONDS = 180;

// Posições recebidas pela integração (BUS_PROVIDER=ingest)
export async function getIngestedPositions(): Promise<VehiclePosition[]> {
  const rows = await db
    .select({
      vehicleId: livePositions.vehicleId,
      lineCode: lines.code,
      latitude: livePositions.latitude,
      longitude: livePositions.longitude,
      speedKmh: livePositions.speedKmh,
      heading: livePositions.heading,
      sentAt: livePositions.sentAt,
    })
    .from(livePositions)
    .innerJoin(vehicles, eq(vehicles.externalId, livePositions.vehicleId))
    .innerJoin(lines, eq(lines.id, vehicles.lineId))
    .where(
      and(
        eq(vehicles.active, true),
        eq(lines.active, true),
        lineInEffect(),
        gt(livePositions.sentAt, sql`now() - make_interval(secs => ${FRESH_SECONDS})`)
      )
    );

  return rows.map((row) => ({
    vehicleId: row.vehicleId,
    lineCode: row.lineCode,
    latitude: row.latitude,
    longitude: row.longitude,
    speedKmh: row.speedKmh,
    heading: row.heading,
    timestamp: row.sentAt.toISOString(),
  }));
}
