"use client";

import { useEffect, useState } from "react";
import { formatEta, type Arrival } from "@/lib/eta";
import { setMyStop } from "@/lib/my-stop";
import { trackUsage } from "@/lib/usage-client";

type Props = {
  stopId: number;
  stopName: string;
  lines: { code: string; name: string; color: string }[];
};

type Result = { arrivals: Arrival[] } | "error" | null;

export function StopArrivals({ stopId, stopName, lines }: Props) {
  const [result, setResult] = useState<Result>(null);
  const [saved, setSaved] = useState(false);

  // Conta uma leitura de QR Code deste ponto (anônimo)
  useEffect(() => {
    trackUsage("qr", stopId);
  }, [stopId]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(`/api/arrivals?stopId=${stopId}`, { cache: "no-store" });
        if (!res.ok) throw new Error("Falha na resposta");
        const data: { arrivals: Arrival[] } = await res.json();
        if (active) setResult({ arrivals: data.arrivals });
      } catch {
        if (active) setResult("error");
      }
    }
    load();
    const timer = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [stopId]);

  const lineByCode = new Map(lines.map((l) => [l.code, l] as const));
  const arrivals = result && result !== "error" ? result.arrivals : null;

  return (
    <section aria-labelledby="ponto-title" className="mx-auto max-w-xl px-4 py-6">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        Ponto de ônibus
      </p>
      <h1 id="ponto-title" className="mt-1 text-2xl font-bold">
        {stopName}
      </h1>
      <p className="mt-1 text-sm text-muted">
        Linhas: {lines.map((l) => `${l.code} · ${l.name}`).join(" / ")}
      </p>

      {result === null && (
        <div aria-hidden="true" className="mt-5 h-28 animate-pulse rounded-2xl bg-card-2" />
      )}
      {result === "error" && (
        <p role="alert" className="mt-5 text-sm text-amber-600">
          Não foi possível obter a previsão agora. Tentando de novo…
        </p>
      )}
      {arrivals && arrivals.length === 0 && (
        <p className="mt-5 rounded-xl bg-card-2 p-4 text-sm text-muted">
          Nenhum ônibus a caminho deste ponto no momento.
        </p>
      )}

      <ul aria-live="polite" className="mt-5 space-y-2">
        {arrivals?.slice(0, 4).map((arrival) => {
          const line = lineByCode.get(arrival.lineCode);
          return (
            <li
              key={`${arrival.lineCode}-${arrival.vehicleId}`}
              className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4"
            >
              <span
                className="rounded-md px-2 py-0.5 text-sm font-bold text-white"
                style={{ backgroundColor: line?.color ?? "#475569" }}
              >
                {arrival.lineCode}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-muted">
                {arrival.distanceMeters} m · {arrival.vehicleId}
              </span>
              <span className="text-2xl font-extrabold tabular-nums text-brand-ink">
                {formatEta(arrival.etaSeconds)}
              </span>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={() => {
          setMyStop(stopId);
          setSaved(true);
        }}
        className="mt-6 min-h-12 w-full rounded-xl bg-brand px-4 font-semibold text-white"
      >
        {saved ? "Salvo como Meu ponto neste celular" : "Usar como Meu ponto"}
      </button>
    </section>
  );
}
