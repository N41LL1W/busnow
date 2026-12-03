import {
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// Resultado do processamento de cada mensagem recebida
//   accepted  = valida e aplicada (virou a posição atual do veículo)
//   rejected  = inválida (veículo desconhecido, coordenada ruim, data absurda...)
//   duplicate = esse messageId já tinha sido aceito antes (reenvio)
//   ignored   = válida, mas mais antiga que a posição que já temos
export const ingestStatus = pgEnum("ingest_status", [
  "accepted",
  "rejected",
  "duplicate",
  "ignored",
]);

// Registro (log) de TODA mensagem recebida pela integração, com o conteúdo
// original: é daqui que sai a tela de integração e o reprocessamento.
export const ingestLog = pgTable(
  "ingest_log",
  {
    id: serial("id").primaryKey(),
    receivedAt: timestamp("received_at").notNull().defaultNow(),
    status: ingestStatus("status").notNull(),
    reason: text("reason"),
    messageId: text("message_id"),
    vehicleId: text("vehicle_id"),
    // Horário da leitura informado pela empresa
    sentAt: timestamp("sent_at"),
    payload: jsonb("payload").$type<unknown>(),
    attempts: integer("attempts").notNull().default(1),
    reprocessedAt: timestamp("reprocessed_at"),
  },
  (table) => [
    index("ingest_log_received_idx").on(table.receivedAt),
    index("ingest_log_status_idx").on(table.status),
  ]
);

// Identificadores já aceitos: é o que impede a mesma mensagem de ser
// aplicada duas vezes (idempotência). A chave primária garante isso no banco.
export const acceptedMessages = pgTable("accepted_messages", {
  messageId: text("message_id").primaryKey(),
  acceptedAt: timestamp("accepted_at").notNull().defaultNow(),
});

// Última posição conhecida de cada veículo (uma linha por veículo)
export const livePositions = pgTable("live_positions", {
  vehicleId: text("vehicle_id").primaryKey(),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  speedKmh: doublePrecision("speed_kmh").notNull().default(0),
  heading: doublePrecision("heading").notNull().default(0),
  sentAt: timestamp("sent_at").notNull(),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
  messageId: text("message_id").notNull(),
});
