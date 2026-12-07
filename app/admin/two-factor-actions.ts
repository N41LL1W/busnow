"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/db";
import { admins } from "@/db/auth-schema";
import { completeLogin, getCurrentAdmin } from "@/lib/auth";
import { recordAudit } from "@/lib/audit";
import { landingPath, type Role } from "@/lib/permissions";
import { verifyPassword } from "@/lib/password";
import {
  checkSecondFactor,
  clearChallenge,
  decryptSecret,
  encryptSecret,
  getChallenge,
  MAX_CODE_ATTEMPTS,
  registerFailedAttempt,
  replaceRecoveryCodes,
  twoFactorConfigured,
} from "@/lib/two-factor";
import { generateSecret, otpauthUrl, verifyTotp } from "@/lib/totp";
import { adminRecoveryCodes } from "@/db/auth-schema";
import type { FormState } from "./form-state";

const MAX_LENGTH = 200;

// ---------- Segunda etapa do login ----------

export async function verifyLoginCodeAction(
  _previous: FormState,
  formData: FormData
): Promise<FormState> {
  const challenge = await getChallenge();
  if (!challenge) redirect("/admin/login");

  const code = String(formData.get("code") ?? "");
  if (!code || code.length > 40) return { error: "Digite o código." };

  const ok = await checkSecondFactor(challenge.adminId, code);
  if (!ok) {
    const attempts = await registerFailedAttempt(challenge.id);
    if (attempts >= MAX_CODE_ATTEMPTS) {
      await clearChallenge(challenge.id);
      return { error: "Muitas tentativas. Volte e entre de novo com e-mail e senha." };
    }
    return { error: "Código incorreto ou já usado." };
  }

  const [admin] = await db
    .select({ id: admins.id, email: admins.email, name: admins.name, role: admins.role, active: admins.active })
    .from(admins)
    .where(eq(admins.id, challenge.adminId))
    .limit(1);
  await clearChallenge(challenge.id);
  if (!admin || !admin.active) redirect("/admin/login");

  await completeLogin(admin.id);
  await recordAudit(admin, "access.login", "Entrou no painel (verificação em duas etapas)");
  redirect(landingPath(admin.role as Role));
}

export async function cancelChallengeAction() {
  const challenge = await getChallenge();
  await clearChallenge(challenge?.id);
  redirect("/admin/login");
}

// ---------- Configuração (tela Segurança) ----------

export type SetupState = { error?: string; qr?: string; secret?: string } | null;
export type CodesState = { error?: string; codes?: string[] } | null;

export async function startSetupAction(): Promise<SetupState> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  if (!twoFactorConfigured()) {
    return { error: "O servidor ainda não tem a chave TOTP_ENCRYPTION_KEY configurada. Veja as instruções nesta página." };
  }

  const [row] = await db.select({ enabledAt: admins.totpEnabledAt }).from(admins).where(eq(admins.id, admin.id)).limit(1);
  if (row?.enabledAt) return { error: "A verificação em duas etapas já está ativa." };

  const secret = generateSecret();
  await db.update(admins).set({ totpSecret: encryptSecret(secret) }).where(eq(admins.id, admin.id));
  const qr = await QRCode.toDataURL(otpauthUrl(secret, admin.email, "BusNow"), { margin: 1, width: 220 });
  return { qr, secret };
}

export async function confirmSetupAction(
  _previous: CodesState,
  formData: FormData
): Promise<CodesState> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");

  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  const [row] = await db
    .select({ secret: admins.totpSecret, enabledAt: admins.totpEnabledAt })
    .from(admins)
    .where(eq(admins.id, admin.id))
    .limit(1);
  if (!row?.secret || row.enabledAt) return { error: "Comece a configuração de novo." };

  const step = verifyTotp(decryptSecret(row.secret), code, Date.now());
  if (step === null) return { error: "Código incorreto. Confira a hora do celular e tente de novo." };

  await db.update(admins).set({ totpEnabledAt: new Date(), totpLastStep: step }).where(eq(admins.id, admin.id));
  const codes = await replaceRecoveryCodes(admin.id);
  await recordAudit(admin, "access.2fa_enable", "Verificação em duas etapas ativada");
  return { codes };
}

export async function regenerateCodesAction(
  _previous: CodesState,
  formData: FormData
): Promise<CodesState> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");

  const code = String(formData.get("code") ?? "");
  if (!(await checkSecondFactor(admin.id, code))) return { error: "Código incorreto ou já usado." };

  const codes = await replaceRecoveryCodes(admin.id);
  await recordAudit(admin, "access.2fa_codes", "Códigos de recuperação gerados de novo");
  return { codes };
}

export async function disableTwoFactorAction(
  _previous: FormState,
  formData: FormData
): Promise<FormState> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");

  const password = String(formData.get("password") ?? "");
  const code = String(formData.get("code") ?? "");
  if (password.length > MAX_LENGTH) return { error: "Senha longa demais." };

  const [row] = await db.select({ hash: admins.passwordHash }).from(admins).where(eq(admins.id, admin.id)).limit(1);
  if (!row || !(await verifyPassword(password, row.hash))) return { error: "Senha incorreta." };
  if (!(await checkSecondFactor(admin.id, code))) return { error: "Código incorreto ou já usado." };

  await db
    .update(admins)
    .set({ totpSecret: null, totpEnabledAt: null, totpLastStep: null })
    .where(eq(admins.id, admin.id));
  await db.delete(adminRecoveryCodes).where(eq(adminRecoveryCodes.adminId, admin.id));
  await recordAudit(admin, "access.2fa_disable", "Verificação em duas etapas desativada");
  return { ok: true };
}
