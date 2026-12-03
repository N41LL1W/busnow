"use client";

// Conta, de forma anônima, o uso do app. Só o tipo do evento e o número do
// ponto vão para o servidor: nada que identifique a pessoa. Para não contar a
// mesma coisa várias vezes, lembramos na própria aba (sessionStorage) o que
// já foi contado; ao fechar a aba, isso some.
export type UsageKind = "visit" | "stop" | "qr";

const memory = new Set<string>();

export function trackUsage(kind: UsageKind, stopId?: number): void {
  const key = `${kind}:${stopId ?? 0}`;
  if (memory.has(key)) return;
  memory.add(key);

  try {
    const storageKey = `busnow:counted:${key}`;
    if (sessionStorage.getItem(storageKey)) return;
    sessionStorage.setItem(storageKey, "1");
  } catch {
    // sem sessionStorage: a memória da página basta
  }

  try {
    void fetch("/api/usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, stopId }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // contar é opcional: nunca atrapalha o uso do app
  }
}
