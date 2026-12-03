import assert from "node:assert/strict";
import { validateMessage } from "../lib/ingest-validate";

const now = new Date("2026-12-02T12:00:00Z");
const good = {
  messageId: "m-1",
  vehicleId: "BUS-01",
  latitude: -20.99,
  longitude: -47.66,
  speedKmh: 30,
  heading: 90,
  timestamp: "2026-12-02T11:59:50Z",
};

// 1) Mensagem boa
const ok = validateMessage(good, now);
assert.ok(ok.ok && ok.message.sentAt.toISOString() === "2026-12-02T11:59:50.000Z");

// 2) Campos opcionais podem faltar
const minimal = { ...good, speedKmh: undefined, heading: undefined };
assert.ok(validateMessage(minimal, now).ok);

// 3) Coordenada fora do mundo, sem messageId, lixo
assert.ok(!validateMessage({ ...good, latitude: 123 }, now).ok);
assert.ok(!validateMessage({ ...good, messageId: "" }, now).ok);
assert.ok(!validateMessage("texto", now).ok);
assert.ok(!validateMessage(null, now).ok);

// 4) Horário: inválido, no futuro, antigo demais
assert.ok(!validateMessage({ ...good, timestamp: "ontem" }, now).ok);
assert.ok(!validateMessage({ ...good, timestamp: "2026-12-02T13:00:00Z" }, now).ok);
assert.ok(!validateMessage({ ...good, timestamp: "2026-12-01T10:00:00Z" }, now).ok);

// 5) A rejeição guarda os identificadores, para aparecer no log
const bad = validateMessage({ ...good, latitude: 123 }, now);
assert.ok(!bad.ok && bad.messageId === "m-1" && bad.vehicleId === "BUS-01");

console.log("Integração (validação): tudo certo");
