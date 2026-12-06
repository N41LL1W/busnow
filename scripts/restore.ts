import { config } from "dotenv";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";

config({ path: ".env.local" });

const USAGE = `Uso:
  npm run restore -- <arquivo.json>              (só confere o arquivo)
  npm run restore -- <arquivo.json> --confirmar  (SUBSTITUI os dados atuais)`;

// Datas voltam do JSON como texto: convertemos de novo para Date
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function reviveDates(rows: Record<string, unknown>[]): any[] {
  return rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).map(([key, value]) => [
        key,
        typeof value === "string" &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(value)
          ? new Date(value)
          : value,
      ])
    )
  );
}

async function main() {
  const [path, flag] = process.argv.slice(2);
  if (!path) {
    console.log(USAGE);
    process.exit(1);
  }

  const backup = JSON.parse(readFileSync(path, "utf8"));
  if (backup.format !== "busnow-backup-v1") {
    throw new Error("Arquivo não é um backup do BusNow.");
  }
  const sha = createHash("sha256").update(JSON.stringify(backup.data)).digest("hex");
  if (sha !== backup.sha256) {
    throw new Error("O arquivo foi alterado ou está corrompido (SHA-256 não confere).");
  }

  console.log(`Backup de ${backup.createdAt} íntegro. Registros:`, backup.counts);
  if (flag !== "--confirmar") {
    console.log("Nada foi alterado. Use --confirmar para restaurar.");
    return;
  }

  const { db } = await import("../db");
  const schema = await import("../db/schema");
  const settings = await import("../db/settings-schema");
  const d = backup.data;
  // Backups antigos (antes da rodada 6) não têm estas tabelas
  d.operators ??= [];
  d.fares ??= [];
  d.incidents ??= [];
  d.attachments ??= [];

  // Tudo ou nada: apaga (filhos antes dos pais) e regrava na ordem inversa.
  // Os ids originais são mantidos, então as ligações continuam certas.
  // Linhas de lines_stops/schedules/vehicles dependem de lines e stops.
  await db.batch([
    db.delete(schema.attachments),
    db.delete(schema.incidents),
    db.delete(schema.fares),
    db.delete(schema.lineStops),
    db.delete(schema.schedules),
    db.delete(schema.vehicles),
    db.delete(schema.holidays),
    db.delete(schema.stops),
    db.delete(schema.lines),
    db.delete(schema.operators),
    db.delete(settings.notices),
    db.delete(settings.siteSettings),
    ...(d.operators.length ? [db.insert(schema.operators).values(reviveDates(d.operators))] : []),
    ...(d.lines.length ? [db.insert(schema.lines).values(reviveDates(d.lines))] : []),
    ...(d.stops.length ? [db.insert(schema.stops).values(reviveDates(d.stops))] : []),
    ...(d.lineStops.length ? [db.insert(schema.lineStops).values(d.lineStops)] : []),
    ...(d.schedules.length ? [db.insert(schema.schedules).values(d.schedules)] : []),
    ...(d.holidays.length ? [db.insert(schema.holidays).values(d.holidays)] : []),
    ...(d.vehicles.length ? [db.insert(schema.vehicles).values(d.vehicles)] : []),
    ...(d.fares.length ? [db.insert(schema.fares).values(reviveDates(d.fares))] : []),
    ...(d.incidents.length ? [db.insert(schema.incidents).values(reviveDates(d.incidents))] : []),
    ...(d.attachments.length ? [db.insert(schema.attachments).values(reviveDates(d.attachments))] : []),
    ...(d.siteSettings.length
      ? [db.insert(settings.siteSettings).values(reviveDates(d.siteSettings))]
      : []),
    ...(d.notices.length ? [db.insert(settings.notices).values(reviveDates(d.notices))] : []),
  ] as Parameters<typeof db.batch>[0]);

  // Como regravamos com os ids originais, o contador automático de cada
  // tabela precisa ser reposicionado, senão o próximo cadastro repetiria um id.
  for (const table of [
    "operators",
    "fares",
    "incidents",
    "attachments",
    "lines",
    "stops",
    "line_stops",
    "schedules",
    "vehicles",
    "notices",
  ]) {
    await db.execute(
      sql.raw(
        `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1), (SELECT COUNT(*) FROM ${table}) > 0)`
      )
    );
  }

  console.log("Restauração concluída. Registros gravados:", backup.counts);
}

main().catch((error) => {
  console.error("Falha:", error.message ?? error);
  process.exit(1);
});
