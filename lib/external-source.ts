import { eq } from "drizzle-orm";
import { db } from "@/db";
import { externalSources } from "@/db/external-schema";
import {
  buildVehiclesUrl,
  checkBaseUrl,
  DEFAULT_SOURCE,
  normalizeMbtaVehicles,
  type ExternalVehicle,
  type SourceConfig,
} from "./external-source-rules";
import { decryptSecret, twoFactorConfigured } from "./two-factor";

export type StoredSource = SourceConfig & {
  hasApiKey: boolean;
  updatedAt: Date | null;
};

// Fonte salva no painel (ou a padrão, enquanto nada foi salvo)
export async function readSource(): Promise<StoredSource> {
  const [row] = await db
    .select()
    .from(externalSources)
    .where(eq(externalSources.id, 1))
    .limit(1);
  if (!row) return { ...DEFAULT_SOURCE, hasApiKey: false, updatedAt: null };
  return {
    name: row.name,
    baseUrl: row.baseUrl,
    routeFilter: row.routeFilter,
    vehicleLimit: row.vehicleLimit,
    active: row.active,
    hasApiKey: Boolean(row.apiKeyEnc),
    updatedAt: row.updatedAt,
  };
}

export async function readSavedApiKey(): Promise<string | null> {
  const [row] = await db
    .select({ key: externalSources.apiKeyEnc })
    .from(externalSources)
    .where(eq(externalSources.id, 1))
    .limit(1);
  if (!row?.key || !twoFactorConfigured()) return null;
  try {
    return decryptSecret(row.key);
  } catch {
    return null;
  }
}

const TIMEOUT_MS = 8000;
const MAX_BYTES = 2 * 1024 * 1024;

export type JsonResult =
  { ok: true; payload: unknown } | { ok: false; error: string };

// Busca um caminho da API (ex.: /routes) com todas as proteções abaixo
export async function fetchExternalJson(
  baseUrl: string,
  path: string,
  params: Record<string, string>,
  apiKey: string | null,
): Promise<JsonResult> {
  const checked = checkBaseUrl(baseUrl);
  if (!checked.ok) return { ok: false, error: checked.error };
  try {
    const query = new URLSearchParams(params);
    const response = await fetch(`${checked.url}${path}?${query}`, {
      headers: {
        Accept: "application/vnd.api+json",
        ...(apiKey ? { "x-api-key": apiKey } : {}),
      },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      const hint =
        response.status === 403 || response.status === 401
          ? " (confira a chave da API)"
          : "";
      return {
        ok: false,
        error: `A API respondeu HTTP ${response.status}${hint}.`,
      };
    }
    const text = await response.text();
    if (text.length > MAX_BYTES)
      return { ok: false, error: "Resposta grande demais." };
    try {
      return { ok: true, payload: JSON.parse(text) };
    } catch {
      return { ok: false, error: "A resposta não é um JSON válido." };
    }
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return {
      ok: false,
      error: timeout
        ? "A API demorou demais para responder."
        : "Não foi possível acessar a API.",
    };
  }
}

export type FetchResult =
  | { ok: true; vehicles: ExternalVehicle[]; fetchedAt: string }
  | { ok: false; error: string };

// Busca os veículos na API externa com várias proteções: endereço público
// por https, sem seguir redirecionamentos, limite de tempo e de tamanho.
export async function fetchExternalVehicles(
  config: Pick<SourceConfig, "baseUrl" | "routeFilter" | "vehicleLimit">,
  apiKey: string | null,
): Promise<FetchResult> {
  const checked = checkBaseUrl(config.baseUrl);
  if (!checked.ok) return { ok: false, error: checked.error };

  try {
    const response = await fetch(
      buildVehiclesUrl({ ...config, baseUrl: checked.url }),
      {
        headers: {
          Accept: "application/vnd.api+json",
          ...(apiKey ? { "x-api-key": apiKey } : {}),
        },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );
    if (!response.ok) {
      const hint =
        response.status === 403 || response.status === 401
          ? " (confira a chave da API)"
          : "";
      return {
        ok: false,
        error: `A API respondeu HTTP ${response.status}${hint}.`,
      };
    }
    const text = await response.text();
    if (text.length > MAX_BYTES)
      return { ok: false, error: "Resposta grande demais." };
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      return { ok: false, error: "A resposta não é um JSON válido." };
    }
    const now = new Date();
    return {
      ok: true,
      vehicles: normalizeMbtaVehicles(payload, now, config.vehicleLimit),
      fetchedAt: now.toISOString(),
    };
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return {
      ok: false,
      error: timeout
        ? "A API demorou demais para responder."
        : "Não foi possível acessar a API.",
    };
  }
}
