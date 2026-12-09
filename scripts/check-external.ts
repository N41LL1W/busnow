import assert from "node:assert/strict";
import {
  buildVehiclesUrl,
  checkBaseUrl,
  decodePolyline,
  isSafeId,
  normalizeMbtaPredictions,
  normalizeMbtaRoutes,
  normalizeMbtaShapes,
  normalizeMbtaStops,
  normalizeMbtaVehicles,
  parseRouteFilter,
} from "../lib/external-source-rules";

// 1) Endereço: só https público
assert.deepEqual(checkBaseUrl("https://api-v3.mbta.com/"), {
  ok: true,
  url: "https://api-v3.mbta.com",
});
for (const bad of [
  "",
  "texto",
  "http://api-v3.mbta.com",
  "https://localhost",
  "https://127.0.0.1",
  "https://10.0.0.5",
  "https://[::1]",
  "https://servidor",
  "https://base.internal",
  "https://user:senha@api.exemplo.com",
  "https://api.exemplo.com:8443",
  "https://api.exemplo.com/?x=1",
]) {
  assert.equal(checkBaseUrl(bad).ok, false, `deveria recusar: ${bad}`);
}

// 2) Filtro de rotas
assert.deepEqual(parseRouteFilter(" 1, 66 ,"), {
  ok: true,
  routes: ["1", "66"],
});
assert.equal(parseRouteFilter("1;DROP").ok, false);
assert.equal(
  parseRouteFilter(Array.from({ length: 21 }, (_, i) => `r${i}`).join(",")).ok,
  false,
);

// 3) URL montada
const url = new URL(
  buildVehiclesUrl({
    baseUrl: "https://api-v3.mbta.com",
    routeFilter: "1,66",
    vehicleLimit: 99,
  }),
);
assert.equal(url.pathname, "/vehicles");
assert.equal(url.searchParams.get("filter[route_type]"), "3");
assert.equal(url.searchParams.get("filter[route]"), "1,66");
assert.equal(url.searchParams.get("page[limit]"), "50");

// 4) Conversão da resposta
const now = new Date("2026-12-09T15:00:00Z");
const payload = {
  data: [
    {
      id: "y1",
      attributes: {
        label: "1737",
        latitude: 42.36,
        longitude: -71.06,
        bearing: 370,
        speed: 10,
        current_status: "IN_TRANSIT_TO",
        updated_at: "2026-12-09T14:59:50Z",
      },
      relationships: { route: { data: { id: "66" } } },
    },
    {
      id: "y2",
      attributes: {
        latitude: null,
        longitude: -71,
        updated_at: "2026-12-09T14:59:50Z",
      },
    },
    {
      id: "y3",
      attributes: {
        latitude: 42.3,
        longitude: -71,
        updated_at: "2026-12-09T14:00:00Z",
      },
    },
    {
      id: "y4",
      attributes: {
        latitude: 200,
        longitude: -71,
        updated_at: "2026-12-09T14:59:50Z",
      },
    },
    {
      attributes: {
        latitude: 42.3,
        longitude: -71,
        updated_at: "2026-12-09T14:59:50Z",
      },
    },
  ],
};
const vehicles = normalizeMbtaVehicles(payload, now);
assert.equal(vehicles.length, 1);
assert.deepEqual(
  {
    label: vehicles[0].label,
    heading: vehicles[0].heading,
    speed: vehicles[0].speedKmh,
    route: vehicles[0].routeId,
  },
  { label: "1737", heading: 10, speed: 36, route: "66" },
);
assert.deepEqual(normalizeMbtaVehicles({}, now), []);
assert.equal(normalizeMbtaVehicles(payload, now, 0).length, 0);

// 5) Identificadores seguros
assert.ok(isSafeId("66") && isSafeId("place-sstat") && isSafeId("Red"));
assert.ok(
  !isSafeId("") &&
    !isSafeId("a b") &&
    !isSafeId("../x") &&
    !isSafeId("x".repeat(41)),
);

// 6) Linhas: só ônibus (type 3), em ordem natural, cor validada
const routes = normalizeMbtaRoutes({
  data: [
    {
      id: "66",
      attributes: {
        type: 3,
        short_name: "66",
        long_name: "Harvard - Dudley",
        color: "FFC72C",
      },
    },
    {
      id: "1",
      attributes: {
        type: 3,
        short_name: "1",
        long_name: "Harvard - Nubian",
        color: "zzz",
      },
    },
    {
      id: "10",
      attributes: { type: 3, short_name: "10", long_name: "City Point" },
    },
    {
      id: "Red",
      attributes: {
        type: 1,
        short_name: "",
        long_name: "Red Line",
        color: "DA291C",
      },
    },
  ],
});
assert.deepEqual(
  routes.map((r) => r.id),
  ["1", "10", "66"],
);
assert.equal(routes[0].color, "#2563eb");
assert.equal(routes[2].color, "#FFC72C");

// 7) Pontos
const stops = normalizeMbtaStops({
  data: [
    {
      id: "s1",
      attributes: { name: "Harvard", latitude: 42.373, longitude: -71.119 },
    },
    {
      id: "s2",
      attributes: { name: "Sem posição", latitude: null, longitude: -71 },
    },
    {
      id: "../s3",
      attributes: { name: "Id ruim", latitude: 42, longitude: -71 },
    },
  ],
});
assert.deepEqual(
  stops.map((s) => s.id),
  ["s1"],
);

// 8) Polyline (exemplo oficial do Google)
const decoded = decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
assert.equal(decoded.length, 3);
assert.deepEqual(decoded[0], [38.5, -120.2]);
assert.deepEqual(decoded[1], [40.7, -120.95]);
assert.deepEqual(decoded[2], [43.252, -126.453]);
assert.deepEqual(decodePolyline("!!!"), []); // lixo não derruba
assert.deepEqual(decodePolyline("_p~iF"), []); // texto cortado ao meio
assert.equal(
  normalizeMbtaShapes({
    data: [
      { id: "a", attributes: { polyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@" } },
      { id: "b", attributes: {} },
    ],
  }).length,
  1,
);
assert.equal(
  normalizeMbtaShapes(
    {
      data: [
        { id: "a", attributes: { polyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@" } },
      ],
    },
    0,
  ).length,
  0,
);

// 9) Previsões
const pnow = new Date("2026-12-09T15:00:00Z");
const arrivals = normalizeMbtaPredictions(
  {
    data: [
      {
        id: "p2",
        attributes: { arrival_time: "2026-12-09T15:10:00Z", direction_id: 1 },
        relationships: { route: { data: { id: "66" } } },
      },
      {
        id: "p1",
        attributes: {
          arrival_time: "2026-12-09T15:03:00Z",
          status: "Stopped 1 stop away",
        },
        relationships: { route: { data: { id: "1" } } },
      },
      { id: "p3", attributes: { arrival_time: null, departure_time: null } },
      { id: "p4", attributes: { arrival_time: "2026-12-09T14:00:00Z" } },
    ],
  },
  pnow,
);
assert.deepEqual(
  arrivals.map((a) => [a.routeId, a.minutes]),
  [
    ["1", 3],
    ["66", 10],
  ],
);
assert.equal(arrivals[0].status, "Stopped 1 stop away");

console.log("Fonte externa: tudo certo");
