"use server";

import { db } from "@/db";
import { externalSources } from "@/db/external-schema";
import { requireAdmin } from "@/lib/admin-guard";
import { recordAudit } from "@/lib/audit";
import { fetchExternalVehicles, readSavedApiKey } from "@/lib/external-source";
import {
  checkBaseUrl,
  MAX_VEHICLES,
  parseRouteFilter,
  type ExternalVehicle,
} from "@/lib/external-source-rules";
import { encryptSecret, twoFactorConfigured } from "@/lib/two-factor";
import type { FormState } from "../form-state";

type Fields =
  | {
      ok: true;
      name: string;
      baseUrl: string;
      routeFilter: string;
      vehicleLimit: number;
      active: boolean;
      newKey: string;
      removeKey: boolean;
    }
  | { ok: false; error: string };

function readFields(formData: FormData): Fields {
  const name = String(formData.get("name") ?? "").trim();
  if (name === "" || name.length > 60)
    return { ok: false, error: "Nome: informe até 60 caracteres." };

  const url = checkBaseUrl(String(formData.get("baseUrl") ?? ""));
  if (!url.ok) return { ok: false, error: url.error };

  const routes = parseRouteFilter(String(formData.get("routeFilter") ?? ""));
  if (!routes.ok) return { ok: false, error: routes.error };

  const limit = Number(formData.get("vehicleLimit"));
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_VEHICLES) {
    return {
      ok: false,
      error: `Quantidade de ônibus: de 1 a ${MAX_VEHICLES}.`,
    };
  }

  const newKey = String(formData.get("apiKey") ?? "").trim();
  if (newKey.length > 200 || /\s/.test(newKey)) {
    return {
      ok: false,
      error: "Chave da API inválida (sem espaços, até 200 caracteres).",
    };
  }

  return {
    ok: true,
    name,
    baseUrl: url.url,
    routeFilter: routes.routes.join(","),
    vehicleLimit: limit,
    active: formData.get("active") === "on",
    newKey,
    removeKey: formData.get("removeKey") === "on",
  };
}

export async function saveSourceAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const admin = await requireAdmin("settings.write");
  const fields = readFields(formData);
  if (!fields.ok) return { error: fields.error };

  if (fields.newKey && !twoFactorConfigured()) {
    return {
      error:
        "Para guardar a chave com segurança, defina TOTP_ENCRYPTION_KEY (32+ caracteres) no ambiente.",
    };
  }

  // undefined = manter a chave que já está salva
  let apiKeyEnc: string | null | undefined;
  if (fields.removeKey) apiKeyEnc = null;
  else if (fields.newKey) apiKeyEnc = encryptSecret(fields.newKey);

  const values = {
    name: fields.name,
    baseUrl: fields.baseUrl,
    routeFilter: fields.routeFilter,
    vehicleLimit: fields.vehicleLimit,
    active: fields.active,
    updatedAt: new Date(),
    updatedBy: admin.email,
  };

  await db
    .insert(externalSources)
    .values({ id: 1, ...values, apiKeyEnc: apiKeyEnc ?? null })
    .onConflictDoUpdate({
      target: externalSources.id,
      set: apiKeyEnc === undefined ? values : { ...values, apiKeyEnc },
    });

  await recordAudit(
    admin,
    "integration.external-source",
    `Fonte externa salva: ${fields.name}`,
    {
      baseUrl: fields.baseUrl,
      routeFilter: fields.routeFilter,
      active: fields.active,
      keyChanged: apiKeyEnc !== undefined,
    },
  );
  return { ok: true };
}

export type TestState =
  | null
  | { ok: false; error: string }
  | { ok: true; count: number; fetchedAt: string; sample: ExternalVehicle[] };

// Testa com o que está na tela (mesmo sem salvar). Sem chave nova, usa a salva.
export async function testSourceAction(
  _previous: TestState,
  formData: FormData,
): Promise<TestState> {
  await requireAdmin("settings.write");
  const fields = readFields(formData);
  if (!fields.ok) return { ok: false, error: fields.error };

  const key = fields.removeKey
    ? null
    : fields.newKey || (await readSavedApiKey());
  const result = await fetchExternalVehicles(fields, key);
  if (!result.ok) return { ok: false, error: result.error };
  return {
    ok: true,
    count: result.vehicles.length,
    fetchedAt: result.fetchedAt,
    sample: result.vehicles.slice(0, 5),
  };
}
