import { and, asc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { ingestLog, livePositions } from "@/db/ingest-schema";
import { fares, holidays, incidents, lines, operators, lineStops, schedules, stops, vehicles } from "@/db/schema";
import { notices } from "@/db/settings-schema";
import { usageDaily } from "@/db/usage-schema";
import { getSaoPauloDateKey } from "@/lib/time";

export type Check = {
  key: string;
  title: string;
  help: string;
  items: string[]; // o que precisa de atenção (vazio = tudo certo)
};

const DAY_LABEL = {
  weekday: "segunda a sexta",
  saturday: "sábado",
  sunday: "domingo",
} as const;

// Relatório de situação: o que está incompleto ou desatualizado no cadastro
export async function getSituationReport(): Promise<{
  generatedAt: Date;
  checks: Check[];
}> {
  const [activeLines, fleet, scheduleRows, activeStops, noticeRows] =
    await Promise.all([
      db.select().from(lines).where(eq(lines.active, true)).orderBy(asc(lines.code)),
      db.select().from(vehicles).where(eq(vehicles.active, true)),
      db.select({ lineId: schedules.lineId, day: schedules.dayType }).from(schedules).where(eq(schedules.direction, 0)),
      db
        .select({ id: stops.id, name: stops.name, confirmed: stops.confirmed })
        .from(stops)
        .where(eq(stops.kind, "stop")),
      db
        .select({ id: notices.id, message: notices.message, endsAt: notices.endsAt })
        .from(notices)
        .where(and(eq(notices.active, true), lt(notices.endsAt, sql`now()`))),
    ]);

  const linkedStopIds = await db
    .selectDistinct({ id: lineStops.stopId })
    .from(lineStops);
  const linked = new Set(linkedStopIds.map((row) => row.id));

  const year = getSaoPauloDateKey().slice(0, 4);
  const [holidayCount] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(holidays)
    .where(sql`${holidays.date} >= ${`${year}-01-01`} and ${holidays.date} <= ${`${year}-12-31`}`);

  const [rejected] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(ingestLog)
    .where(eq(ingestLog.status, "rejected"));

  const checks: Check[] = [];

  checks.push({
    key: "linhas-sem-veiculo",
    title: "Linhas ativas sem veículo",
    help: "Sem veículo cadastrado e ativo, a linha não aparece no mapa nem tem previsão.",
    items: activeLines
      .filter((line) => !fleet.some((v) => v.lineId === line.id))
      .map((line) => `${line.code} · ${line.name}`),
  });

  const missingSchedules: string[] = [];
  for (const line of activeLines) {
    for (const day of ["weekday", "saturday", "sunday"] as const) {
      const has = scheduleRows.some((row) => row.lineId === line.id && row.day === day);
      if (!has) missingSchedules.push(`${line.code}: sem horários de ${DAY_LABEL[day]}`);
    }
  }
  checks.push({
    key: "linhas-sem-horario",
    title: "Linhas sem horários",
    help: "Dia sem horário cadastrado significa dia sem ônibus para o passageiro.",
    items: missingSchedules,
  });

  checks.push({
    key: "linhas-sem-duracao",
    title: "Linhas sem duração da volta",
    help: "Sem a duração, a previsão e a simulação usam uma velocidade fixa, menos precisa.",
    items: activeLines
      .filter((line) => line.tripMinutes === null)
      .map((line) => `${line.code} · ${line.name}`),
  });

  checks.push({
    key: "linhas-sem-tracado",
    title: "Linhas sem traçado pelas ruas",
    help: "Sem o traçado, o mapa liga as paradas com linhas retas.",
    items: activeLines
      .filter((line) => line.geometry === null)
      .map((line) => `${line.code} · ${line.name}`),
  });

  checks.push({
    key: "paradas-nao-conferidas",
    title: "Paradas com posição não conferida",
    help: "Alguém ainda precisa confirmar no mapa se o ponto está no lugar certo.",
    items: activeStops.filter((s) => !s.confirmed && linked.has(s.id)).map((s) => s.name),
  });

  checks.push({
    key: "paradas-sem-linha",
    title: "Paradas que não estão em nenhuma linha",
    help: "Cadastro sobrando: ou entra em uma linha, ou pode ser excluída.",
    items: activeStops.filter((s) => !linked.has(s.id)).map((s) => s.name),
  });

  checks.push({
    key: "avisos-vencidos",
    title: "Avisos vencidos ainda ativos",
    help: "O prazo acabou; o aviso não aparece mais, mas continua na lista.",
    items: noticeRows.map((n) => n.message.slice(0, 80)),
  });

  checks.push({
    key: "feriados",
    title: "Feriados do ano",
    help: "Sem feriados cadastrados, em feriado o app mostra os horários de dia útil.",
    items: holidayCount.total === 0 ? [`Nenhum feriado cadastrado em ${year}`] : [],
  });

  // Só faz sentido quando as posições vêm da empresa
  if ((process.env.BUS_PROVIDER ?? "simulator") === "ingest") {
    const live = await db
      .select({ id: livePositions.vehicleId })
      .from(livePositions)
      .where(gte(livePositions.sentAt, sql`now() - interval '3 minutes'`));
    const liveIds = new Set(live.map((row) => row.id));
    checks.push({
      key: "veiculos-sem-sinal",
      title: "Veículos sem sinal há mais de 3 minutos",
      help: "Podem estar desligados, fora de serviço ou com o rastreador sem comunicação.",
      items: fleet.filter((v) => !liveIds.has(v.externalId)).map((v) => `${v.label} (${v.externalId})`),
    });
  }

  checks.push({
    key: "integracao-rejeitadas",
    title: "Mensagens da integração rejeitadas",
    help: "Veja em Integração o motivo; corrigindo a causa, use Reprocessar.",
    items: rejected.total > 0 ? [`${rejected.total} mensagens rejeitadas`] : [],
  });

  // Tarifas, contratos e ocorrências (rodada 6)
  const todaySql = sql`(now() at time zone 'America/Sao_Paulo')::date`;
  const [fareRows, operatorRows, openIncidents] = await Promise.all([
    db
      .select({ lineId: fares.lineId })
      .from(fares)
      .where(and(sql`${fares.startsOn} <= ${todaySql}`, or(isNull(fares.endsOn), sql`${fares.endsOn} >= ${todaySql}`))),
    db.select().from(operators),
    db
      .select()
      .from(incidents)
      .where(and(isNull(incidents.resolvedAt), sql`${incidents.occurredAt} < now() - interval '7 days'`)),
  ]);
  const hasGlobalFare = fareRows.some((f) => f.lineId === null);
  const fareLineIds = new Set(fareRows.map((f) => f.lineId));
  checks.push({
    key: "linhas-sem-tarifa",
    title: "Linhas sem tarifa em vigor",
    help: "Cadastre a tarifa em Tarifas (para uma linha ou para todas).",
    items: hasGlobalFare
      ? []
      : activeLines.filter((l) => !fareLineIds.has(l.id)).map((l) => `${l.code} · ${l.name}`),
  });

  const today = getSaoPauloDateKey();
  const limitDate = new Date(`${today}T12:00:00-03:00`);
  limitDate.setDate(limitDate.getDate() + 60);
  const limit = limitDate.toISOString().slice(0, 10);
  checks.push({
    key: "contratos",
    title: "Contratos vencidos ou vencendo em 60 dias",
    help: "Renove o contrato e atualize a data em Operadoras.",
    items: operatorRows
      .filter((o) => o.contractEnd && o.contractEnd <= limit)
      .map((o) => `${o.name}: ${o.contractEnd! < today ? "vencido" : "vence"} em ${o.contractEnd!.split("-").reverse().join("/")}`),
  });

  checks.push({
    key: "ocorrencias-abertas",
    title: "Ocorrências abertas há mais de 7 dias",
    help: "Registre a solução em Ocorrências ou verifique com a operadora.",
    items: openIncidents.map((i) => `#${i.id} · ${i.description.slice(0, 70)}`),
  });

  return { generatedAt: new Date(), checks };
}

export type UsageReport = {
  from: string;
  to: string;
  days: { day: string; visits: number; stops: number; qr: number }[];
  topStops: { stopId: number; name: string; stop: number; qr: number; total: number }[];
  totals: { visits: number; stops: number; qr: number };
};

function addDays(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

// Estatísticas somadas: nenhuma linha aqui identifica uma pessoa
export async function getUsageReport(days = 30): Promise<UsageReport> {
  const to = getSaoPauloDateKey();
  const from = addDays(to, -(days - 1));

  const rows = await db
    .select()
    .from(usageDaily)
    .where(gte(usageDaily.day, from));

  const byDay = new Map<string, { visits: number; stops: number; qr: number }>();
  for (let i = 0; i < days; i++) {
    byDay.set(addDays(from, i), { visits: 0, stops: 0, qr: 0 });
  }
  const byStop = new Map<number, { stop: number; qr: number }>();

  for (const row of rows) {
    const day = byDay.get(row.day);
    if (!day) continue;
    if (row.kind === "visit") day.visits += row.total;
    if (row.kind === "stop") day.stops += row.total;
    if (row.kind === "qr") day.qr += row.total;
    if (row.stopId > 0 && (row.kind === "stop" || row.kind === "qr")) {
      const entry = byStop.get(row.stopId) ?? { stop: 0, qr: 0 };
      if (row.kind === "stop") entry.stop += row.total;
      else entry.qr += row.total;
      byStop.set(row.stopId, entry);
    }
  }

  const stopIds = [...byStop.keys()];
  const names = stopIds.length
    ? await db.select({ id: stops.id, name: stops.name }).from(stops).where(inArray(stops.id, stopIds))
    : [];
  const nameById = new Map(names.map((s) => [s.id, s.name] as const));

  const dayList = [...byDay.entries()].map(([day, v]) => ({ day, ...v }));
  const topStops = [...byStop.entries()]
    .map(([stopId, v]) => ({
      stopId,
      name: nameById.get(stopId) ?? `Ponto ${stopId} (excluído)`,
      ...v,
      total: v.stop + v.qr,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    from,
    to,
    days: dayList,
    topStops,
    totals: {
      visits: dayList.reduce((sum, d) => sum + d.visits, 0),
      stops: dayList.reduce((sum, d) => sum + d.stops, 0),
      qr: dayList.reduce((sum, d) => sum + d.qr, 0),
    },
  };
}
