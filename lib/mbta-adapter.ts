// Adaptador de teste: transforma veículos da API V3 da MBTA (Boston) no
// formato aceito por POST /api/ingest/positions. Funções puras, sem rede,
// para poderem ser testadas (scripts/check-mbta.ts).

export type IngestMessage = {
  messageId: string;
  vehicleId: string;
  latitude: number;
  longitude: number;
  speedKmh?: number;
  heading?: number;
  timestamp: string;
};

export type MapOptions = {
  /** Prefixo do identificador no BusNow (o externalId do veículo cadastrado). */
  prefix: string;
  /** Leva as posições para perto de Brodowski (só simulação). */
  shiftToBrodowski: boolean;
  now: Date;
};

// Centro de Boston -> centro de Brodowski (SP). As distâncias a partir do
// centro de Boston são reduzidas (SCALE) para os ônibus ficarem a poucos
// quilômetros do centro de Brodowski, e não espalhados por dezenas de km.
const BOSTON = { lat: 42.3601, lon: -71.0589 };
const BRODOWSKI = { lat: -20.993, lon: -47.656 };
const SCALE = 0.15;

function toBrodowski(lat: number, lon: number) {
  return {
    lat: BRODOWSKI.lat + (lat - BOSTON.lat) * SCALE,
    lon: BRODOWSKI.lon + (lon - BOSTON.lon) * SCALE,
  };
}

type MbtaVehicle = {
  id?: unknown;
  attributes?: {
    latitude?: unknown;
    longitude?: unknown;
    bearing?: unknown;
    speed?: unknown;
    updated_at?: unknown;
  };
};

export type MapResult = {
  messages: IngestMessage[];
  skipped: { id: string; reason: string }[];
};

const isNum = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

export function mapMbtaVehicles(
  payload: unknown,
  options: MapOptions,
): MapResult {
  const data = (payload as { data?: unknown } | null)?.data;
  const result: MapResult = { messages: [], skipped: [] };
  if (!Array.isArray(data)) {
    result.skipped.push({ id: "-", reason: "resposta sem lista data" });
    return result;
  }
  for (const raw of data as MbtaVehicle[]) {
    const id = typeof raw?.id === "string" ? raw.id : "";
    const a = raw?.attributes;
    if (!id || !a) {
      result.skipped.push({ id: id || "?", reason: "sem id ou attributes" });
      continue;
    }
    if (!isNum(a.latitude) || !isNum(a.longitude)) {
      result.skipped.push({ id, reason: "sem latitude/longitude" });
      continue;
    }
    const updated =
      typeof a.updated_at === "string" ? new Date(a.updated_at) : null;
    if (!updated || Number.isNaN(updated.getTime())) {
      result.skipped.push({ id, reason: "updated_at inválido" });
      continue;
    }
    const age = options.now.getTime() - updated.getTime();
    if (age > 24 * 3600_000) {
      result.skipped.push({ id, reason: "leitura com mais de 24 horas" });
      continue;
    }
    if (age < -4 * 60_000) {
      result.skipped.push({ id, reason: "leitura no futuro" });
      continue;
    }
    const point = options.shiftToBrodowski
      ? toBrodowski(a.latitude, a.longitude)
      : { lat: a.latitude, lon: a.longitude };
    const message: IngestMessage = {
      messageId: `mbta-${id}-${updated.getTime()}`.slice(0, 100),
      vehicleId: `${options.prefix}${id}`.slice(0, 50),
      latitude: round(point.lat, 6),
      longitude: round(point.lon, 6),
      timestamp: updated.toISOString(),
    };
    // A MBTA informa a velocidade em metros por segundo.
    if (isNum(a.speed)) message.speedKmh = round(a.speed * 3.6, 1);
    if (isNum(a.bearing))
      message.heading = ((Math.round(a.bearing) % 360) + 360) % 360;
    result.messages.push(message);
  }
  return result;
}

function round(value: number, digits: number) {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}
