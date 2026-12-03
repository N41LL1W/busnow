import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { stops } from "@/db/schema";
import { usageDaily } from "@/db/usage-schema";
import { getSaoPauloDateKey } from "@/lib/time";

export type UsageKind = "visit" | "stop" | "qr";

// Soma 1 no contador do dia. Para "stop" e "qr", o ponto precisa existir.
export async function recordUsage(
  kind: UsageKind,
  stopId: number
): Promise<boolean> {
  if (kind !== "visit") {
    const [stop] = await db
      .select({ id: stops.id })
      .from(stops)
      .where(eq(stops.id, stopId))
      .limit(1);
    if (!stop) return false;
  }

  await db
    .insert(usageDaily)
    .values({
      day: getSaoPauloDateKey(),
      kind,
      stopId: kind === "visit" ? 0 : stopId,
      total: 1,
    })
    .onConflictDoUpdate({
      target: [usageDaily.day, usageDaily.kind, usageDaily.stopId],
      set: { total: sql`${usageDaily.total} + 1` },
    });
  return true;
}
