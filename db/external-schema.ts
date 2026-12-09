import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// Fonte externa de posições (só para consulta e demonstração; não grava
// posições no mapa de Brodowski). Há uma única linha, com id = 1.
export const externalSources = pgTable("external_sources", {
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
  // Endereço base da API, sempre https (ex.: https://api-v3.mbta.com)
  baseUrl: text("base_url").notNull(),
  // Rotas separadas por vírgula; vazio = todas as linhas de ônibus
  routeFilter: text("route_filter").notNull().default(""),
  vehicleLimit: integer("vehicle_limit").notNull().default(20),
  // Chave da API, cifrada (AES-256-GCM). Nunca volta para a tela.
  apiKeyEnc: text("api_key_enc"),
  active: boolean("active").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  updatedBy: text("updated_by"),
});
