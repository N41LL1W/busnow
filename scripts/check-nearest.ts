import assert from "node:assert/strict";
import { findNearestStops, formatDistance } from "../lib/nearest-stop";

const stops = [
  { id: 1, name: "Rodoviária", latitude: -20.9955, longitude: -47.6564 },
  { id: 2, name: "Praça", latitude: -20.9985, longitude: -47.6564 }, // ~330 m ao sul
  { id: 3, name: "Longe", latitude: -21.05, longitude: -47.6564 }, // ~6 km
  { id: 1, name: "Rodoviária (outra linha)", latitude: -20.9955, longitude: -47.6564 },
];

// 1) A mais perto vem primeiro; parada repetida (duas linhas) conta uma vez
const near = findNearestStops({ latitude: -20.9956, longitude: -47.6564 }, stops, 3);
assert.deepEqual(near.map((s) => s.id), [1, 2, 3]);
assert.equal(near[0].name, "Rodoviária");

// 2) Estando perto da "Praça", ela vence
assert.equal(findNearestStops({ latitude: -20.9984, longitude: -47.6564 }, stops, 1)[0].id, 2);

// 3) Sem paradas: lista vazia
assert.equal(findNearestStops({ latitude: 0, longitude: 0 }, [], 3).length, 0);

// 4) Formato da distância
assert.equal(formatDistance(234), "230 m");
assert.equal(formatDistance(1450), "1,5 km");

console.log("Parada mais próxima: tudo certo");
