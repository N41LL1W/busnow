import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// Perfis de acesso (veja lib/permissions.ts)
//   admin   = tudo
//   editor  = cadastros, horários, feriados, avisos e importação
//   auditor = só leitura: atividades (auditoria) e exportações
export const adminRole = pgEnum("admin_role", ["admin", "editor", "auditor"]);

// Quem pode entrar no painel
export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(), // sempre em minúsculas
  name: text("name").notNull(),
  // Nunca guardamos a senha: só a "impressão" dela (scrypt)
  passwordHash: text("password_hash").notNull(),
  // Contas já existentes continuam com acesso total
  role: adminRole("role").notNull().default("admin"),
  active: boolean("active").notNull().default(true),
  // Proteção contra tentativas de adivinhar a senha
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until"),
  lastLoginAt: timestamp("last_login_at"),
  // Verificação em duas etapas (aplicativo autenticador, TOTP).
  // totpSecret = segredo CIFRADO (nunca em texto aberto). Enquanto
  // totpEnabledAt estiver vazio, a configuração ainda não foi confirmada.
  totpSecret: text("totp_secret"),
  totpEnabledAt: timestamp("totp_enabled_at"),
  // Último intervalo de 30 s já usado: impede reutilizar o mesmo código
  totpLastStep: integer("totp_last_step"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Acessos em andamento. O cookie do navegador guarda um código sorteado, e
// aqui fica só a impressão dele: quem lê o banco não consegue entrar.
export const adminSessions = pgTable("admin_sessions", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id")
    .notNull()
    .references(() => admins.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Códigos de recuperação (uso único) para quem perder o aparelho.
// Guardamos só a impressão de cada código.
export const adminRecoveryCodes = pgTable("admin_recovery_codes", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id")
    .notNull()
    .references(() => admins.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Entre a senha certa e o código da segunda etapa: um "desafio" curto (5 min)
export const adminLoginChallenges = pgTable("admin_login_challenges", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id")
    .notNull()
    .references(() => admins.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
