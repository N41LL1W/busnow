// Regras puras da fonte externa (sem banco e sem rede), para poderem ser
// testadas em scripts/check-external.ts.

export type SourceConfig = {
  name: string;
  baseUrl: string;
  routeFilter: string;
  vehicleLimit: number;
  active: boolean;
};

// Usado enquanto o painel não foi preenchido: a API pública da MBTA (Boston)
export const DEFAULT_SOURCE: SourceConfig = {
  name: "MBTA (Boston)",
  baseUrl: "https://api-v3.mbta.com",
  routeFilter: "",
  vehicleLimit: 20,
  active: true,
};

export const MAX_VEHICLES = 50;

export type UrlCheck = { ok: true; url: string } | { ok: false; error: string };

// O servidor vai buscar este endereço, então só aceitamos endereços públicos
// por https: nada de localhost, IP direto, rede interna, usuário/senha ou porta.
export function checkBaseUrl(input: string): UrlCheck {
  const text = input.trim();
  if (text === "") return { ok: false, error: "Informe o endereço da API." };
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return {
      ok: false,
      error: "Endereço inválido. Use o formato https://api.exemplo.com",
    };
  }
  if (url.protocol !== "https:")
    return { ok: false, error: "O endereço precisa começar com https://" };
  if (url.username || url.password)
    return { ok: false, error: "Não coloque usuário e senha no endereço." };
  if (url.port)
    return { ok: false, error: "Portas diferentes da padrão não são aceitas." };
  if (url.search || url.hash)
    return { ok: false, error: "Informe só o endereço base, sem ? nem #." };
  const host = url.hostname.toLowerCase();
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[");
  const internal =
    host === "localhost" ||
    !host.includes(".") ||
    [".local", ".localhost", ".internal", ".lan", ".home"].some((suffix) =>
      host.endsWith(suffix),
    );
  if (isIp || internal) {
    return {
      ok: false,
      error:
        "Use um endereço público com nome de domínio (nada de IP, localhost ou rede interna).",
    };
  }
  return {
    ok: true,
    url: `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, "")}`,
  };
}

// "1, 66,Red" -> ["1","66","Red"]; recusa caracteres estranhos
export function parseRouteFilter(
  input: string,
): { ok: true; routes: string[] } | { ok: false; error: string } {
  const routes = input
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (routes.length > 20)
    return { ok: false, error: "Filtro de rotas: no máximo 20 rotas." };
  if (routes.some((route) => !/^[A-Za-z0-9_.:-]{1,40}$/.test(route))) {
    return {
      ok: false,
      error: "Filtro de rotas: use só letras, números e vírgulas (ex.: 1,66).",
    };
  }
  return { ok: true, routes };
}

export function buildVehiclesUrl(
  config: Pick<SourceConfig, "baseUrl" | "routeFilter" | "vehicleLimit">,
): string {
  const params = new URLSearchParams();
  params.set("filter[route_type]", "3"); // 3 = ônibus (GTFS)
  const parsed = parseRouteFilter(config.routeFilter);
  if (parsed.ok && parsed.routes.length > 0)
    params.set("filter[route]", parsed.routes.join(","));
  params.set(
    "page[limit]",
    String(Math.max(1, Math.min(MAX_VEHICLES, config.vehicleLimit))),
  );
  return `${config.baseUrl.replace(/\/$/, "")}/vehicles?${params}`;
}

export type ExternalVehicle = {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  heading: number | null;
  speedKmh: number | null;
  status: string | null;
  routeId: string | null;
  updatedAt: string;
};

const isNum = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

// Converte a resposta da API V3 da MBTA em uma lista simples. O que vier
// fora do esperado é descartado (a resposta vem de fora: nunca confie nela).
export function normalizeMbtaVehicles(
  payload: unknown,
  now: Date,
  limit = MAX_VEHICLES,
): ExternalVehicle[] {
  const data = (payload as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return [];
  const out: ExternalVehicle[] = [];
  for (const raw of data) {
    if (out.length >= limit) break;
    const item = raw as {
      id?: unknown;
      attributes?: Record<string, unknown>;
      relationships?: { route?: { data?: { id?: unknown } | null } };
    } | null;
    const a = item?.attributes;
    if (typeof item?.id !== "string" || !a) continue;
    if (!isNum(a.latitude) || !isNum(a.longitude)) continue;
    if (Math.abs(a.latitude) > 90 || Math.abs(a.longitude) > 180) continue;
    const updated =
      typeof a.updated_at === "string" ? new Date(a.updated_at) : null;
    if (!updated || Number.isNaN(updated.getTime())) continue;
    if (now.getTime() - updated.getTime() > 10 * 60_000) continue; // parado há mais de 10 min
    const routeId = item.relationships?.route?.data?.id;
    out.push({
      id: item.id.slice(0, 40),
      label: (typeof a.label === "string" && a.label ? a.label : item.id).slice(
        0,
        40,
      ),
      latitude: a.latitude,
      longitude: a.longitude,
      heading: isNum(a.bearing)
        ? ((Math.round(a.bearing) % 360) + 360) % 360
        : null,
      speedKmh: isNum(a.speed) ? Math.round(a.speed * 3.6 * 10) / 10 : null,
      status:
        typeof a.current_status === "string"
          ? a.current_status.slice(0, 30)
          : null,
      routeId: typeof routeId === "string" ? routeId.slice(0, 40) : null,
      updatedAt: updated.toISOString(),
    });
  }
  return out;
}

// ---------- Rotas, pontos, trajetos e previsões (API V3 da MBTA) ----------

// Identificadores que vêm da tela (rota, ponto): só caracteres seguros
export function isSafeId(value: string): boolean {
  return /^[A-Za-z0-9_.:-]{1,40}$/.test(value);
}

type JsonItem = {
  id?: unknown;
  attributes?: Record<string, unknown>;
  relationships?: Record<
    string,
    { data?: { id?: unknown } | null } | undefined
  >;
};

function items(payload: unknown): JsonItem[] {
  const data = (payload as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as JsonItem[]) : [];
}

const str = (value: unknown, max: number) =>
  typeof value === "string" ? value.slice(0, max) : "";

export type RouteInfo = {
  id: string;
  shortName: string;
  longName: string;
  color: string;
};

// Só linhas de ônibus (type 3), em ordem natural (1, 2, 10, 66...)
export function normalizeMbtaRoutes(payload: unknown): RouteInfo[] {
  const out: RouteInfo[] = [];
  for (const item of items(payload)) {
    const a = item.attributes;
    if (typeof item.id !== "string" || !isSafeId(item.id) || !a || a.type !== 3)
      continue;
    const color = str(a.color, 6);
    out.push({
      id: item.id,
      shortName: str(a.short_name, 20),
      longName: str(a.long_name, 80),
      color: /^[0-9A-Fa-f]{6}$/.test(color) ? `#${color}` : "#2563eb",
    });
  }
  return out.sort((x, y) =>
    (x.shortName || x.id).localeCompare(y.shortName || y.id, "en", {
      numeric: true,
    }),
  );
}

export type StopInfo = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
};

export function normalizeMbtaStops(payload: unknown, limit = 300): StopInfo[] {
  const out: StopInfo[] = [];
  for (const item of items(payload)) {
    if (out.length >= limit) break;
    const a = item.attributes;
    if (typeof item.id !== "string" || !isSafeId(item.id) || !a) continue;
    if (!isNum(a.latitude) || !isNum(a.longitude)) continue;
    if (Math.abs(a.latitude) > 90 || Math.abs(a.longitude) > 180) continue;
    out.push({
      id: item.id,
      name: str(a.name, 80) || item.id,
      latitude: a.latitude,
      longitude: a.longitude,
    });
  }
  return out;
}

// Decodifica o formato "encoded polyline" do Google (5 casas decimais)
export function decodePolyline(
  encoded: string,
  maxPoints = 5000,
): [number, number][] {
  const points: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lon = 0;
  const readValue = (): number | null => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      if (index >= encoded.length) return null;
      byte = encoded.charCodeAt(index++) - 63;
      if (byte < 0 || byte > 63) return null;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && shift < 35);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length && points.length < maxPoints) {
    const dLat = readValue();
    const dLon = readValue();
    if (dLat === null || dLon === null) break;
    lat += dLat;
    lon += dLon;
    points.push([lat / 1e5, lon / 1e5]);
  }
  return points;
}

// Desenhos dos trajetos (campo polyline). Sem o campo, devolve lista vazia.
export function normalizeMbtaShapes(
  payload: unknown,
  maxShapes = 4,
): [number, number][][] {
  const out: [number, number][][] = [];
  for (const item of items(payload)) {
    if (out.length >= maxShapes) break;
    const polyline = item.attributes?.polyline;
    if (typeof polyline !== "string" || polyline.length > 200_000) continue;
    const points = decodePolyline(polyline);
    const valid = points.every(
      ([la, lo]) => Math.abs(la) <= 90 && Math.abs(lo) <= 180,
    );
    if (points.length >= 2 && valid) out.push(points);
  }
  return out;
}

export type ArrivalInfo = {
  routeId: string | null;
  directionId: number | null;
  time: string;
  minutes: number;
  status: string | null;
};

// Previsões de chegada de um ponto, as mais próximas primeiro
export function normalizeMbtaPredictions(
  payload: unknown,
  now: Date,
  limit = 6,
): ArrivalInfo[] {
  const out: ArrivalInfo[] = [];
  for (const item of items(payload)) {
    const a = item.attributes;
    if (!a) continue;
    const raw =
      typeof a.arrival_time === "string"
        ? a.arrival_time
        : typeof a.departure_time === "string"
          ? a.departure_time
          : null;
    const when = raw ? new Date(raw) : null;
    if (!when || Number.isNaN(when.getTime())) continue;
    const minutes = Math.round((when.getTime() - now.getTime()) / 60_000);
    if (minutes < -1 || minutes > 24 * 60) continue;
    const routeId = item.relationships?.route?.data?.id;
    out.push({
      routeId: typeof routeId === "string" ? routeId.slice(0, 40) : null,
      directionId: isNum(a.direction_id) ? a.direction_id : null,
      time: when.toISOString(),
      minutes: Math.max(0, minutes),
      status: typeof a.status === "string" ? a.status.slice(0, 60) : null,
    });
  }
  return out.sort((x, y) => x.time.localeCompare(y.time)).slice(0, limit);
}
