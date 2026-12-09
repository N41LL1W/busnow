import assert from "node:assert/strict";
import { mapMbtaVehicles } from "../lib/mbta-adapter";
import { validateMessage } from "../lib/ingest-validate";

const now = new Date("2026-12-07T15:00:00Z");
const opts = { prefix: "MBTA-", shiftToBrodowski: false, now };
const payload = {
  data: [
    {
      id: "y1",
      attributes: {
        latitude: 42.36,
        longitude: -71.06,
        bearing: 370,
        speed: 10,
        updated_at: "2026-12-07T14:59:50Z",
      },
    },
    {
      id: "y2",
      attributes: {
        latitude: 42.35,
        longitude: -71.07,
        updated_at: "2026-12-07T14:59:00Z",
      },
    },
    {
      id: "y3",
      attributes: {
        latitude: null,
        longitude: -71.07,
        updated_at: "2026-12-07T14:59:00Z",
      },
    },
    {
      id: "y4",
      attributes: {
        latitude: 42.3,
        longitude: -71.1,
        updated_at: "2026-12-05T10:00:00Z",
      },
    },
    {
      id: "y5",
      attributes: { latitude: 42.3, longitude: -71.1, updated_at: "lixo" },
    },
  ],
};

const r = mapMbtaVehicles(payload, opts);
assert.equal(r.messages.length, 2);
assert.equal(r.skipped.length, 3);

// m/s -> km/h, direção normalizada, ids com prefixo, messageId único por leitura
const first = r.messages[0];
assert.equal(first.vehicleId, "MBTA-y1");
assert.equal(first.speedKmh, 36);
assert.equal(first.heading, 10);
assert.ok(first.messageId.startsWith("mbta-y1-"));
assert.equal(r.messages[1].speedKmh, undefined);

// Toda mensagem gerada passa na validação da API do BusNow
for (const m of r.messages) assert.ok(validateMessage(m, now).ok);

// Modo Brodowski: o centro de Boston vai para o centro de Brodowski e as
// distâncias diminuem, ficando tudo a poucos km
const center = mapMbtaVehicles(
  {
    data: [
      {
        id: "c",
        attributes: {
          latitude: 42.3601,
          longitude: -71.0589,
          updated_at: "2026-12-07T14:59:50Z",
        },
      },
    ],
  },
  { ...opts, shiftToBrodowski: true },
);
assert.ok(Math.abs(center.messages[0].latitude - -20.993) < 0.001);
assert.ok(Math.abs(center.messages[0].longitude - -47.656) < 0.001);
const far = mapMbtaVehicles(
  {
    data: [
      {
        id: "f",
        attributes: {
          latitude: 42.5601,
          longitude: -70.8589,
          updated_at: "2026-12-07T14:59:50Z",
        },
      },
    ],
  },
  { ...opts, shiftToBrodowski: true },
);
assert.ok(Math.abs(far.messages[0].latitude - -20.993) < 0.05);
assert.ok(Math.abs(far.messages[0].longitude - -47.656) < 0.05);

// Resposta sem lista
assert.equal(mapMbtaVehicles({}, opts).messages.length, 0);

console.log("Adaptador MBTA: tudo certo");
