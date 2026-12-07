import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { adminLoginChallenges, adminRecoveryCodes, admins } from "@/db/auth-schema";
import {
  generateRecoveryCode,
  looksLikeRecoveryCode,
  normalizeRecoveryCode,
  verifyTotp,
} from "@/lib/totp";

const CHALLENGE_COOKIE = "busnow_2fa";
const CHALLENGE_MINUTES = 5;
export const MAX_CODE_ATTEMPTS = 5;
export const RECOVERY_CODE_COUNT = 10;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

// ---------- Cifra do segredo (AES-256-GCM) ----------

// A chave vem de TOTP_ENCRYPTION_KEY (variável de ambiente). Sem ela não
// ativamos a verificação: guardar o segredo em texto aberto enfraquece a ideia.
export function twoFactorConfigured(): boolean {
  return (process.env.TOTP_ENCRYPTION_KEY ?? "").length >= 32;
}

function encryptionKey(): Buffer {
  const secret = process.env.TOTP_ENCRYPTION_KEY ?? "";
  if (secret.length < 32) throw new Error("TOTP_ENCRYPTION_KEY ausente ou curta (mínimo 32 caracteres).");
  return createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), data.toString("base64url")].join(".");
}

export function decryptSecret(stored: string): string {
  const [version, iv, tag, data] = stored.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Segredo em formato desconhecido.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

// ---------- Códigos de recuperação ----------

// Apaga os antigos e cria um conjunto novo; devolve os códigos em texto
// (esta é a única vez em que aparecem)
export async function replaceRecoveryCodes(adminId: number): Promise<string[]> {
  const codes = Array.from({ length: RECOVERY_CODE_COUNT }, generateRecoveryCode);
  await db.delete(adminRecoveryCodes).where(eq(adminRecoveryCodes.adminId, adminId));
  await db.insert(adminRecoveryCodes).values(
    codes.map((code) => ({ adminId, codeHash: sha256(normalizeRecoveryCode(code)) }))
  );
  return codes;
}

export async function countUnusedRecoveryCodes(adminId: number): Promise<number> {
  const rows = await db
    .select({ id: adminRecoveryCodes.id })
    .from(adminRecoveryCodes)
    .where(and(eq(adminRecoveryCodes.adminId, adminId), isNull(adminRecoveryCodes.usedAt)));
  return rows.length;
}

async function consumeRecoveryCode(adminId: number, input: string): Promise<boolean> {
  const hash = sha256(normalizeRecoveryCode(input));
  const used = await db
    .update(adminRecoveryCodes)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(adminRecoveryCodes.adminId, adminId),
        eq(adminRecoveryCodes.codeHash, hash),
        isNull(adminRecoveryCodes.usedAt)
      )
    )
    .returning({ id: adminRecoveryCodes.id });
  return used.length > 0;
}

// ---------- Conferir um código (aplicativo ou recuperação) ----------

// Confere o código digitado de uma pessoa que JÁ tem a verificação ativa.
// Aceita o código de 6 dígitos ou um código de recuperação.
export async function checkSecondFactor(adminId: number, input: string): Promise<boolean> {
  const [row] = await db
    .select({ secret: admins.totpSecret, enabledAt: admins.totpEnabledAt, lastStep: admins.totpLastStep })
    .from(admins)
    .where(eq(admins.id, adminId))
    .limit(1);
  if (!row?.secret || !row.enabledAt) return false;

  const trimmed = input.trim();
  if (/^\d{6}$/.test(trimmed.replace(/\s/g, ""))) {
    const step = verifyTotp(decryptSecret(row.secret), trimmed.replace(/\s/g, ""), Date.now(), row.lastStep ?? -1);
    if (step === null) return false;
    // Só vale se este intervalo ainda não foi usado (impede reaproveitar o código)
    const updated = await db
      .update(admins)
      .set({ totpLastStep: step })
      .where(and(eq(admins.id, adminId), sql`coalesce(${admins.totpLastStep}, -1) < ${step}`))
      .returning({ id: admins.id });
    return updated.length > 0;
  }
  if (looksLikeRecoveryCode(trimmed)) return consumeRecoveryCode(adminId, trimmed);
  return false;
}

// ---------- Desafio entre senha e código ----------

export async function createChallenge(adminId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + CHALLENGE_MINUTES * 60 * 1000);
  await db.delete(adminLoginChallenges).where(lt(adminLoginChallenges.expiresAt, new Date()));
  await db.insert(adminLoginChallenges).values({ adminId, tokenHash: sha256(token), expiresAt });

  (await cookies()).set(CHALLENGE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/admin",
    expires: expiresAt,
  });
}

export async function getChallenge() {
  const token = (await cookies()).get(CHALLENGE_COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select()
    .from(adminLoginChallenges)
    .where(and(eq(adminLoginChallenges.tokenHash, sha256(token)), gt(adminLoginChallenges.expiresAt, sql`now()`)))
    .limit(1);
  return row ?? null;
}

export async function clearChallenge(id?: number) {
  if (id !== undefined) await db.delete(adminLoginChallenges).where(eq(adminLoginChallenges.id, id));
  (await cookies()).delete({ name: CHALLENGE_COOKIE, path: "/admin" });
}

export async function registerFailedAttempt(id: number): Promise<number> {
  const [row] = await db
    .update(adminLoginChallenges)
    .set({ attempts: sql`${adminLoginChallenges.attempts} + 1` })
    .where(eq(adminLoginChallenges.id, id))
    .returning({ attempts: adminLoginChallenges.attempts });
  return row?.attempts ?? MAX_CODE_ATTEMPTS;
}
