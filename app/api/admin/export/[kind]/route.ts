import { asc, desc, eq } from "drizzle-orm";
import { connection, NextResponse } from "next/server";
import { db } from "@/db";
import { auditLog } from "@/db/audit-schema";
import { fares, incidents, lines, lineStops, operators, schedules, stops } from "@/db/schema";
import { FARE_LABELS } from "@/lib/fares-rules";
import { INCIDENT_KINDS } from "@/lib/incidents";
import { requireAdminApi, getCurrentAdmin } from "@/lib/auth";
import { recordAudit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { getSituationReport, getUsageReport } from "@/lib/reports";
import { getSaoPauloDateKey } from "@/lib/time";

const KINDS = [
  "linhas",
  "paradas",
  "horarios",
  "operadoras",
  "tarifas",
  "ocorrencias",
  "atividades",
  "relatorio-situacao",
  "uso",
  "pontos-mais-consultados",
] as const;
type Kind = (typeof KINDS)[number];

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "medium",
});

async function build(kind: Kind): Promise<{ csv: string; count: number }> {
  if (kind === "linhas") {
    const rows = await db.select().from(lines).orderBy(asc(lines.code));
    return {
      count: rows.length,
      csv: toCsv(
        ["codigo", "nome", "cor", "ativa", "minutos_da_volta"],
        rows.map((l) => [l.code, l.name, l.color, l.active ? "sim" : "não", l.tripMinutes])
      ),
    };
  }

  if (kind === "paradas") {
    const rows = await db
      .select({
        line: lines.code,
        position: lineStops.position,
        name: stops.name,
        kind: stops.kind,
        latitude: stops.latitude,
        longitude: stops.longitude,
        offset: lineStops.offsetMinutes,
        confirmed: stops.confirmed,
      })
      .from(lineStops)
      .innerJoin(lines, eq(lineStops.lineId, lines.id))
      .innerJoin(stops, eq(lineStops.stopId, stops.id))
      .where(eq(lineStops.direction, 0))
      .orderBy(asc(lines.code), asc(lineStops.position));
    return {
      count: rows.length,
      csv: toCsv(
        ["linha", "ordem", "nome", "tipo", "latitude", "longitude", "minutos_apos_saida", "conferida"],
        rows.map((r) => [
          r.line,
          r.position,
          r.name,
          r.kind === "stop" ? "parada" : "curva",
          r.latitude,
          r.longitude,
          r.offset,
          r.confirmed ? "sim" : "não",
        ])
      ),
    };
  }

  if (kind === "horarios") {
    const rows = await db
      .select({
        line: lines.code,
        day: schedules.dayType,
        time: schedules.departureTime,
      })
      .from(schedules)
      .innerJoin(lines, eq(schedules.lineId, lines.id))
      .where(eq(schedules.direction, 0))
      .orderBy(asc(lines.code), asc(schedules.dayType), asc(schedules.departureTime));
    return {
      count: rows.length,
      csv: toCsv(
        ["linha", "tipo_dia", "saida"],
        rows.map((r) => [r.line, r.day, r.time.slice(0, 5)])
      ),
    };
  }

  if (kind === "operadoras") {
    const rows = await db.select().from(operators).orderBy(asc(operators.name));
    return {
      count: rows.length,
      csv: toCsv(
        ["nome", "cnpj", "contato", "telefone", "email", "contrato", "inicio_contrato", "fim_contrato", "observacoes"],
        rows.map((o) => [
          o.name, o.cnpj ?? "", o.contactName ?? "", o.contactPhone ?? "", o.contactEmail ?? "",
          o.contractNumber ?? "", o.contractStart ?? "", o.contractEnd ?? "", o.notes ?? "",
        ])
      ),
    };
  }

  if (kind === "tarifas") {
    const rows = await db
      .select({ f: fares, code: lines.code })
      .from(fares)
      .leftJoin(lines, eq(fares.lineId, lines.id))
      .orderBy(asc(fares.startsOn), asc(fares.id));
    return {
      count: rows.length,
      csv: toCsv(
        ["linha", "tipo", "valor_reais", "inicio", "fim"],
        rows.map(({ f, code }) => [
          code ?? "todas",
          FARE_LABELS[f.kind],
          (f.amountCents / 100).toFixed(2).replace(".", ","),
          f.startsOn,
          f.endsOn ?? "",
        ])
      ),
    };
  }

  if (kind === "ocorrencias") {
    const rows = await db
      .select({ i: incidents, code: lines.code })
      .from(incidents)
      .leftJoin(lines, eq(incidents.lineId, lines.id))
      .orderBy(desc(incidents.occurredAt));
    return {
      count: rows.length,
      csv: toCsv(
        ["data_hora", "tipo", "linha", "veiculo", "descricao", "resolvida_em", "solucao"],
        rows.map(({ i, code }) => [
          dateTime.format(i.occurredAt),
          INCIDENT_KINDS[i.kind],
          code ?? "",
          i.vehicleCode ?? "",
          i.description,
          i.resolvedAt ? dateTime.format(i.resolvedAt) : "",
          i.resolution ?? "",
        ])
      ),
    };
  }

  if (kind === "relatorio-situacao") {
    const { checks } = await getSituationReport();
    const rows = checks.flatMap((check) =>
      check.items.length === 0
        ? [[check.title, "ok", ""]]
        : check.items.map((item) => [check.title, "atenção", item])
    );
    return { count: rows.length, csv: toCsv(["verificacao", "situacao", "item"], rows) };
  }

  if (kind === "uso") {
    const report = await getUsageReport(90);
    return {
      count: report.days.length,
      csv: toCsv(
        ["data", "acessos", "pontos_escolhidos", "qr_lidos"],
        report.days.map((d) => [d.day, d.visits, d.stops, d.qr])
      ),
    };
  }

  if (kind === "pontos-mais-consultados") {
    const report = await getUsageReport(90);
    return {
      count: report.topStops.length,
      csv: toCsv(
        ["ponto", "pontos_escolhidos", "qr_lidos", "total"],
        report.topStops.map((s) => [s.name, s.stop, s.qr, s.total])
      ),
    };
  }

  const rows = await db
    .select()
    .from(auditLog)
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
    .limit(10000);
  return {
    count: rows.length,
    csv: toCsv(
      ["data_hora", "responsavel", "email", "acao", "resumo"],
      rows.map((r) => [dateTime.format(r.createdAt), r.adminName, r.adminEmail, r.action, r.summary])
    ),
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ kind: string }> }
) {
  await connection();

  // Atividades trazem nomes e e-mails de quem trabalha no painel: só quem
  // tem permissão de auditoria baixa. Os demais arquivos: qualquer perfil.
  const { kind: requested } = await context.params;
  const denied = await requireAdminApi(
    request,
    requested === "atividades" ? "audit.view" : "data.export"
  );
  if (denied) return denied;

  const { kind } = await context.params;
  if (!KINDS.includes(kind as Kind)) {
    return NextResponse.json({ error: "Tipo de exportação inválido." }, { status: 404 });
  }

  const { csv, count } = await build(kind as Kind);

  const admin = await getCurrentAdmin();
  if (admin) {
    await recordAudit(admin, "data.export", `Exportação CSV: ${kind} (${count} registros)`, {
      kind,
      count,
    });
  }

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="busnow-${kind}-${getSaoPauloDateKey()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
