// Cache em memória para as consultas à API de fora: muita gente na página
// não multiplica as chamadas. Guarda também as falhas por pouco tempo.
type Entry = { at: number; ttl: number; value: unknown };

const store = new Map<string, Entry>();
const MAX_ENTRIES = 300;

export async function cached<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  failTtlMs = 5000,
): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.value as T;

  const value = await load();
  const failed =
    typeof value === "object" &&
    value !== null &&
    (value as { ok?: unknown }).ok === false;
  if (store.size >= MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }
  store.set(key, { at: Date.now(), ttl: failed ? failTtlMs : ttlMs, value });
  return value;
}
