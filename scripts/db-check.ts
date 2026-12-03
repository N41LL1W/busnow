import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";

config({ path: ".env.local" });

async function main() {
  const url = process.env.DATABASE_URL!;
  const sql = neon(url);
  const [row] = await sql`
    select current_database() as banco,
      (select count(*) from drizzle.__drizzle_migrations)::int as migracoes,
      exists (select 1 from information_schema.columns
              where table_name = 'admins' and column_name = 'role') as tem_role`;
  console.log({ servidor: new URL(url).host, ...row });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});