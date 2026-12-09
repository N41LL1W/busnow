import { config } from "dotenv";
import { mapMbtaVehicles, type IngestMessage } from "../lib/mbta-adapter";

config({ path: ".env.local" });

// Adaptador de TESTE (Rodada 9): lê posições de ônibus reais da API V3 da MBTA
// (Boston) e envia ao BusNow por POST /api/ingest/positions.
//
//   npm run demo:mbta -- --list                    lista os ids para cadastrar
//   npm run demo:mbta -- --once                    uma leitura e sai
//   npm run demo:mbta                              repete a cada 15 s (Ctrl+C para parar)
//
// Opções: --base URL (padrão http://localhost:3000)  --limit N (padrão 5)
//         --route ID[,ID]  (ex.: 1,66; sem isso, todos os ônibus)
//         --interval S (padrão 15, mínimo 5)  --prefix TXT (padrão MBTA-)
//         --brodowski  (soma um deslocamento para as posições caírem em Brodowski)
// Variáveis: INGEST_API_KEY (obrigatória, exceto com --list), MBTA_API_KEY (opcional),
//            MBTA_URL (padrão https://api-v3.mbta.com).
// Cada veículo precisa estar cadastrado no painel com externalId = prefixo + id
// (ex.: MBTA-y1234) e ligado a uma linha.

function arg(name: string, fallback?: string) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const next = process.argv[i + 1];
  return next && !next.startsWith("--") ? next : "true";
}
const flag = (name: string) => process.argv.includes(`--${name}`);

const base = arg("base", "http://localhost:3000")!.replace(/\/$/, "");
const limit = Math.max(1, Math.min(50, Number(arg("limit", "5")) || 5));
const routes = arg("route");
const interval = Math.max(5, Number(arg("interval", "15")) || 15);
const prefix = arg("prefix", "MBTA-")!;
const mbtaUrl = (
  process.env.MBTA_URL?.trim() || "https://api-v3.mbta.com"
).replace(/\/$/, "");
const ingestKey = process.env.INGEST_API_KEY?.trim();
const mbtaKey = process.env.MBTA_API_KEY?.trim();

async function readMbta() {
  const params = new URLSearchParams();
  params.set("filter[route_type]", "3"); // 3 = ônibus (GTFS)
  if (routes) params.set("filter[route]", routes);
  params.set("page[limit]", String(limit));
  const response = await fetch(`${mbtaUrl}/vehicles?${params}`, {
    headers: {
      Accept: "application/vnd.api+json",
      ...(mbtaKey ? { "x-api-key": mbtaKey } : {}),
    },
  });
  if (!response.ok) throw new Error(`MBTA respondeu HTTP ${response.status}`);
  const payload = (await response.json()) as { data?: unknown[] };
  if (Array.isArray(payload.data)) payload.data = payload.data.slice(0, limit);
  return payload;
}

const sent = new Set<string>();

async function cycle() {
  const payload = await readMbta();
  const { messages, skipped } = mapMbtaVehicles(payload, {
    prefix,
    shiftToBrodowski: flag("brodowski"),
    now: new Date(),
  });

  if (flag("list")) {
    console.log(
      `Cadastre no painel (Cadastros) estes ${messages.length} veículo(s), com o identificador externo abaixo:`,
    );
    for (const m of messages) console.log(`  ${m.vehicleId}`);
    return;
  }

  const fresh: IngestMessage[] = messages.filter((m) => !sent.has(m.messageId));
  for (const s of skipped) console.log(`  ignorado ${s.id}: ${s.reason}`);
  if (fresh.length === 0) {
    console.log(`${new Date().toLocaleTimeString()} sem posições novas`);
    return;
  }

  const response = await fetch(`${base}/api/ingest/positions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ingestKey}`,
    },
    body: JSON.stringify({ messages: fresh }),
  });
  const body = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (response.ok) for (const m of fresh) sent.add(m.messageId);
  console.log(
    `${new Date().toLocaleTimeString()} enviadas ${fresh.length} -> HTTP ${response.status}`,
    body.error ??
      `aceitas ${body.accepted} | duplicadas ${body.duplicates} | ignoradas ${body.ignored} | rejeitadas ${body.rejected}`,
  );
  const results = Array.isArray(body.results)
    ? (body.results as {
        status?: string;
        reason?: string;
        messageId?: string;
      }[])
    : [];
  for (const r of results)
    if (r.status === "rejected")
      console.log(`  rejeitada ${r.messageId}: ${r.reason}`);
}

async function main() {
  if (!flag("list") && !ingestKey) {
    console.log(
      "Defina INGEST_API_KEY no .env.local (a mesma da Vercel/local).",
    );
    process.exit(1);
  }
  if (flag("list") || flag("once")) {
    await cycle();
    return;
  }
  console.log(
    `Lendo a MBTA a cada ${interval} s e enviando para ${base}. Ctrl+C para parar.`,
  );
  for (;;) {
    try {
      await cycle();
    } catch (error) {
      console.log(
        "Falha neste ciclo:",
        error instanceof Error ? error.message : error,
      );
    }
    await new Promise((r) => setTimeout(r, interval * 1000));
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
