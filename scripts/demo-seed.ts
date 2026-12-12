import { config } from "dotenv";

config({ path: ".env.local" });

// Dados FICTÍCIOS para um ambiente de demonstração (outro banco, outro projeto
// na Vercel), para mostrar o BusNow sem mexer nos dados reais de ninguém.
//
// Trava dupla, porque este script APAGA os cadastros:
//   1) o .env.local precisa ter DEMO_DATABASE=1 (só coloque no banco de demonstração)
//   2) precisa do argumento --confirmar-demo
async function main() {
  if (process.env.DEMO_DATABASE !== "1") {
    console.error("Recusado: DEMO_DATABASE=1 não está no .env.local.");
    console.error("Use este script só com o banco de DEMONSTRAÇÃO, nunca com o de produção.");
    process.exit(1);
  }
  if (!process.argv.includes("--confirmar-demo")) {
    const host = new URL(process.env.DATABASE_URL!).host;
    console.error(`Banco alvo: ${host}`);
    console.error("Isto APAGA linhas, pontos, horários, tarifas, operadoras e ocorrências deste banco.");
    console.error("Para continuar: npm run demo:seed -- --confirmar-demo");
    process.exit(1);
  }

  const { db } = await import("../db");
  const s = await import("../db/schema");
  const cfg = await import("../db/settings-schema");

  // Apaga na ordem certa (filhos antes dos pais)
  await db.delete(s.attachments);
  await db.delete(s.incidents);
  await db.delete(s.fares);
  await db.delete(s.vehicles);
  await db.delete(s.schedules);
  await db.delete(s.lineStops);
  await db.delete(s.stops);
  await db.delete(s.lines);
  await db.delete(s.operators);
  await db.delete(s.holidays);
  await db.delete(cfg.notices);

  const [operator] = await db
    .insert(s.operators)
    .values({
      name: "Viação Exemplo Ltda (fictícia)",
      cnpj: "11222333000181",
      contactName: "Maria Exemplo",
      contactPhone: "(00) 0000-0000",
      contactEmail: "contato@exemplo.invalid",
      contractNumber: "DEMO-001/2026",
      contractStart: "2026-01-01",
      contractEnd: "2027-12-31",
      notes: "Dados fictícios de demonstração.",
    })
    .returning();

  // Pontos fictícios (nomes inventados), em torno de uma coordenada qualquer
  const base = { lat: -21.0, lon: -47.9 };
  const point = (name: string, dLat: number, dLon: number) => ({
    name,
    latitude: base.lat + dLat,
    longitude: base.lon + dLon,
    kind: "stop" as const,
    confirmed: true,
  });
  const created = await db
    .insert(s.stops)
    .values([
      point("Terminal Central (demo)", 0, 0),
      point("Praça da Matriz (demo)", 0.004, 0.002),
      point("Escola Modelo (demo)", 0.008, 0.004),
      point("Posto de Saúde (demo)", 0.012, 0.002),
      point("Mercado Municipal (demo)", 0.006, -0.004),
      point("Parque das Flores (demo)", 0.010, -0.007),
      point("Ginásio de Esportes (demo)", 0.002, -0.008),
    ])
    .returning();
  const id = (i: number) => created[i].id;

  const [centro, norte] = await db
    .insert(s.lines)
    .values([
      {
        code: "D1",
        name: "Circular Centro (demo)",
        color: "#2563eb",
        tripMinutes: 40,
        operatorId: operator.id,
      },
      {
        code: "D2",
        name: "Circular Bairro Norte (demo)",
        color: "#16a34a",
        tripMinutes: 45,
        operatorId: operator.id,
      },
    ])
    .returning();

  const route = (lineId: number, stopIndexes: number[]) =>
    stopIndexes.map((stopIndex, position) => ({
      lineId,
      stopId: id(stopIndex),
      direction: 0,
      position: position + 1,
      offsetMinutes: position * 7,
    }));
  await db.insert(s.lineStops).values([
    ...route(centro.id, [0, 1, 2, 3, 0]),
    ...route(norte.id, [0, 4, 5, 6, 0]),
  ]);

  // Horários: dia útil a cada 30 min, sábado a cada hora, domingo 4 saídas
  const time = (h: number, m: number) =>
    `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
  const rows: (typeof s.schedules.$inferInsert)[] = [];
  for (const line of [centro, norte]) {
    for (let h = 6; h <= 19; h++) {
      rows.push({ lineId: line.id, direction: 0, dayType: "weekday", departureTime: time(h, 0) });
      rows.push({ lineId: line.id, direction: 0, dayType: "weekday", departureTime: time(h, 30) });
    }
    for (let h = 7; h <= 17; h++) {
      rows.push({ lineId: line.id, direction: 0, dayType: "saturday", departureTime: time(h, 0) });
    }
    for (const h of [8, 10, 14, 16]) {
      rows.push({ lineId: line.id, direction: 0, dayType: "sunday", departureTime: time(h, 0) });
    }
  }
  await db.insert(s.schedules).values(rows);

  await db.insert(s.holidays).values([
    { date: "2026-12-25", name: "Natal", treatAs: "sunday" },
    { date: "2027-01-01", name: "Confraternização Universal", treatAs: "sunday" },
  ]);

  await db.insert(s.fares).values([
    { lineId: null, kind: "full", amountCents: 450, startsOn: "2026-01-01" },
    { lineId: null, kind: "student", amountCents: 225, startsOn: "2026-01-01" },
    { lineId: null, kind: "senior", amountCents: 0, startsOn: "2026-01-01" },
  ]);

  await db.insert(s.vehicles).values([
    { externalId: "DEMO-01", label: "Ônibus 01 (demo)", lineId: centro.id },
    { externalId: "DEMO-02", label: "Ônibus 02 (demo)", lineId: norte.id },
  ]);

  await db.insert(s.incidents).values({
    occurredAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    kind: "delay",
    lineId: centro.id,
    vehicleCode: "DEMO-01",
    description: "Atraso de 15 minutos por obra na Praça da Matriz (exemplo fictício).",
    createdBy: "demo",
  });

  // Identidade da demonstração: nome fictício, estilo ousado (chama atenção) e um aviso de exemplo
  const identity = {
    serviceName: "BusNow Demonstração",
    cityName: "Cidade Exemplo",
    stateCode: "SP",
    tagline: "Acompanhe o circular em tempo real",
    primaryColor: "#1d4ed8",
    contactPhone: "(00) 0000-0000",
    contactEmail: "contato@exemplo.invalid",
    contactSite: "",
    contactHours: "Segunda a sexta, das 8h às 17h",
    contactAddress: "Rua Exemplo, 100 - Centro",
    aboutText:
      "Ambiente de demonstração do BusNow, com dados fictícios. Nenhuma informação aqui é real.",
    layoutStyle: "bold",
    showPoweredBy: true,
  };
  await db
    .insert(cfg.siteSettings)
    .values({ id: 1, ...identity })
    .onConflictDoUpdate({ target: cfg.siteSettings.id, set: { ...identity, updatedAt: new Date() } });

  await db.insert(cfg.notices).values({
    message: "Exemplo de aviso: o circular D1 faz desvio pela Rua Exemplo por causa de obras.",
    severity: "warning",
    startsAt: new Date(Date.now() - 60 * 60 * 1000),
    endsAt: null,
    active: true,
  });

  console.log("Demonstração criada: 2 linhas, 7 pontos, horários, feriados, tarifas, operadora, 2 veículos, 1 ocorrência, 1 aviso e a identidade da \"Cidade Exemplo\" (estilo ousado).");
  console.log("Crie um administrador para a demonstração: npm run admin -- create demo@exemplo.invalid \"Demonstração\"");
}

main().catch((error) => {
  console.error("Falha no seed de demonstração:", error);
  process.exit(1);
});
