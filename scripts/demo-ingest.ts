import { config } from "dotenv";

config({ path: ".env.local" });

// Demonstração da integração (item 20 e 21 do roteiro): envia posições de
// teste para a API e mostra a resposta. Mande DUAS VEZES para ver os duplicados.
//
//   npm run demo:ingest -- <VEICULO> [URL_BASE]
//   ex.: npm run demo:ingest -- SIM-001 http://localhost:3000
//
// O veículo precisa estar cadastrado e ligado a uma linha. Usa INGEST_API_KEY.
async function main() {
  const [vehicleId, base = "http://localhost:3000"] = process.argv.slice(2);
  const key = process.env.INGEST_API_KEY?.trim();
  if (!vehicleId || !key) {
    console.log("Uso: npm run demo:ingest -- <VEICULO> [URL_BASE]  (e INGEST_API_KEY no .env.local)");
    process.exit(1);
  }

  const now = Date.now();
  const stamp = new Date(now).toISOString();
  const minute = Math.floor(now / 60000);

  const messages = [
    // 1) válida (messageId fixo por minuto: repetir no mesmo minuto vira duplicada)
    { messageId: `demo-${vehicleId}-${minute}`, vehicleId, latitude: -20.5915, longitude: -48.0514, speedKmh: 28, heading: 90, timestamp: stamp },
    // 2) rejeitada: coordenada impossível
    { messageId: `demo-ruim-${minute}`, vehicleId, latitude: 999, longitude: -48.05, timestamp: stamp },
    // 3) rejeitada: veículo que não existe (recuperável: cadastre e use Reprocessar)
    { messageId: `demo-fantasma-${minute}`, vehicleId: "VEICULO-NAO-CADASTRADO", latitude: -20.59, longitude: -48.05, timestamp: stamp },
    // 4) rejeitada: sem identificador da mensagem
    { vehicleId, latitude: -20.59, longitude: -48.05, timestamp: stamp },
  ];

  const response = await fetch(`${base}/api/ingest/positions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ messages }),
  });
  console.log("HTTP", response.status);
  console.log(JSON.stringify(await response.json(), null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
