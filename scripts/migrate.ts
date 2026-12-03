import { config } from "dotenv";
import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";

config({ path: ".env.local" });

// Aplica as migrações da pasta drizzle/ pelo próprio driver do projeto
// (com WebSocket, que suporta transações) e MOSTRA o resultado.
// Alternativa ao "drizzle-kit migrate" quando ele não mostra nada nem aplica.
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não encontrada no .env.local");

  neonConfig.webSocketConstructor =
    WebSocket as unknown as typeof neonConfig.webSocketConstructor;

  const pool = new Pool({ connectionString: url });
  const before = await pool.query(
    "select count(*)::int as total from drizzle.__drizzle_migrations"
  );

  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });

  const after = await pool.query(
    "select count(*)::int as total from drizzle.__drizzle_migrations"
  );
  console.log(
    `Servidor: ${new URL(url).host}\nMigrações antes: ${before.rows[0].total}, depois: ${after.rows[0].total}`
  );
  await pool.end();
}

main().catch((error) => {
  console.error("Falha na migração:", error);
  process.exit(1);
});