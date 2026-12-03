import { date, integer, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

// Estatísticas de uso SEM dado pessoal: só contadores somados por dia.
// Não guardamos IP, aparelho, cookie nem horário de cada acesso.
//   kind: "visit" (acesso ao app), "stop" (ponto escolhido), "qr" (QR Code lido)
//   stopId: 0 quando não se aplica (visit)
export const usageDaily = pgTable(
  "usage_daily",
  {
    day: date("day", { mode: "string" }).notNull(),
    kind: text("kind").notNull(),
    stopId: integer("stop_id").notNull().default(0),
    total: integer("total").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.day, table.kind, table.stopId] })]
);
