import { config } from "dotenv";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

config({ path: ".env.local" });

// Backup dos dados do serviço em um único arquivo JSON, com contagem de
// registros e "impressão digital" (SHA-256) para provar que não foi alterado.
// NÃO inclui administradores, sessões nem senhas: isso fica só no banco.
async function main() {
  const { db } = await import("../db");
  const schema = await import("../db/schema");
  const settings = await import("../db/settings-schema");

  const tables = {
    operators: await db.select().from(schema.operators),
    lines: await db.select().from(schema.lines),
    fares: await db.select().from(schema.fares),
    incidents: await db.select().from(schema.incidents),
    attachments: await db.select().from(schema.attachments),
    stops: await db.select().from(schema.stops),
    lineStops: await db.select().from(schema.lineStops),
    schedules: await db.select().from(schema.schedules),
    holidays: await db.select().from(schema.holidays),
    vehicles: await db.select().from(schema.vehicles),
    siteSettings: await db.select().from(settings.siteSettings),
    notices: await db.select().from(settings.notices),
  };

  const counts = Object.fromEntries(
    Object.entries(tables).map(([name, rows]) => [name, rows.length])
  );
  const data = JSON.stringify(tables);
  const sha256 = createHash("sha256").update(data).digest("hex");

  const backup = {
    format: "busnow-backup-v1",
    createdAt: new Date().toISOString(),
    counts,
    sha256,
    data: tables,
  };

  mkdirSync("backups", { recursive: true });
  const stamp = backup.createdAt.replace(/[-:]/g, "").replace(/\..+/, "");
  const file = join("backups", `busnow-${stamp}.json`);
  writeFileSync(file, JSON.stringify(backup));

  console.log(`Backup gravado em ${file}`);
  console.log("Registros:", counts);
  console.log(`SHA-256: ${sha256}`);
  console.log("Atenção: o backup guarda só a lista dos arquivos anexados; os arquivos em si ficam no Vercel Blob.");
}

main().catch((error) => {
  console.error("Falha no backup:", error);
  process.exit(1);
});
