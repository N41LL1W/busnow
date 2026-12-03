import { vehiclePositionsSchema, type VehiclePosition } from "@/lib/schemas";
import { getIngestedPositions } from "@/lib/providers/ingest";
import { getSimulatedPositions } from "@/lib/providers/simulator";

// Único ponto do sistema que sabe de onde vêm as posições.
// BUS_PROVIDER=simulator (demonstração) ou ingest (posições recebidas da
// empresa pela API /api/ingest/positions).
export async function getVehiclePositions(): Promise<VehiclePosition[]> {
  const source = process.env.BUS_PROVIDER ?? "simulator";

  let raw: unknown;
  switch (source) {
    case "simulator":
      raw = await getSimulatedPositions();
      break;
    case "ingest":
      raw = await getIngestedPositions();
      break;
    default:
      throw new Error(`Provedor de posições desconhecido: ${source}`);
  }

  // Valida SEMPRE, venha de onde vier: dado ruim é barrado aqui
  return vehiclePositionsSchema.parse(raw);
}