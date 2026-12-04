"use client";

import { useState } from "react";
import {
  findNearestStops,
  formatDistance,
  type NearStop,
} from "@/lib/nearest-stop";
import { setMyStop } from "@/lib/my-stop";

type StopWithCoords = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
};

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; near: NearStop[] }
  | { kind: "error"; message: string };

// Mais longe que isto das paradas, avisamos que a pessoa está fora das linhas
const FAR_METERS = 3000;

// Acha o ponto mais próximo usando a localização do aparelho.
// A posição só é pedida quando a pessoa toca no botão, é usada apenas aqui,
// na memória deste aparelho, e NUNCA é enviada nem guardada.
export function NearestStopButton({ stops }: { stops: StopWithCoords[] }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  function locate() {
    if (!("geolocation" in navigator)) {
      setState({ kind: "error", message: "Este aparelho não oferece localização." });
      return;
    }
    setState({ kind: "loading" });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const near = findNearestStops(
          { latitude: position.coords.latitude, longitude: position.coords.longitude },
          stops,
          3
        );
        if (near.length === 0) {
          setState({ kind: "error", message: "Não há pontos cadastrados." });
          return;
        }
        setMyStop(near[0].id);
        setState({ kind: "done", near });
      },
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Você não permitiu o uso da localização. Escolha o ponto na lista."
            : error.code === error.TIMEOUT
              ? "Não deu para obter a localização a tempo. Tente de novo ou escolha na lista."
              : "Não foi possível obter a sua localização. Escolha o ponto na lista.";
        setState({ kind: "error", message });
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={locate}
        disabled={state.kind === "loading"}
        className="min-h-11 w-full rounded-xl border border-line px-3 text-sm font-semibold text-ink disabled:opacity-60"
      >
        {state.kind === "loading" ? "Procurando…" : "Achar o ponto mais perto de mim"}
      </button>

      {state.kind === "done" && (
        <div role="status" className="mt-2 text-sm">
          <p>
            Ponto mais perto: <strong>{state.near[0].name}</strong> (
            {formatDistance(state.near[0].meters)}). Já marquei como o seu ponto.
          </p>
          {state.near[0].meters > FAR_METERS && (
            <p className="mt-1 text-amber-600">
              Você parece estar longe das linhas (a {formatDistance(state.near[0].meters)}).
            </p>
          )}
          {state.near.length > 1 && (
            <p className="mt-2 text-xs text-muted">Outros perto de você:</p>
          )}
          <ul className="mt-1 space-y-1">
            {state.near.slice(1).map((stop) => (
              <li key={stop.id}>
                <button
                  type="button"
                  onClick={() => {
                    setMyStop(stop.id);
                    setState({ kind: "done", near: [stop, ...state.near.filter((s) => s.id !== stop.id)] });
                  }}
                  className="min-h-11 w-full rounded-lg bg-card-2 px-3 text-left text-sm"
                >
                  {stop.name} · {formatDistance(stop.meters)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {state.kind === "error" && (
        <p role="alert" className="mt-2 text-sm text-amber-600">
          {state.message}
        </p>
      )}
    </div>
  );
}
