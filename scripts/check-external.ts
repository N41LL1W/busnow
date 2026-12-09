import assert from "node:assert/strict";
import {
  buildVehiclesUrl,
  checkBaseUrl,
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

console.log("Fonte externa: tudo certo");
