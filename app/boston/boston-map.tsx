"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ExternalVehicle } from "@/lib/external-source-rules";

const BOSTON_CENTER: [number, number] = [42.3601, -71.0589];
const REFRESH_MS = 15_000;

type Payload = {
  source: string;
  fetchedAt: string;
  vehicles: ExternalVehicle[];
};

export function BostonMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<Map<string, Marker>>(new Map());
  const libRef = useRef<typeof import("leaflet") | null>(null);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Cria o mapa uma vez
  useEffect(() => {
    let cancelled = false;
    const markers = markersRef.current;
    async function init() {
      const L = await import("leaflet");
      if (cancelled || !containerRef.current) return;
      const map = L.map(containerRef.current).setView(BOSTON_CENTER, 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      mapRef.current = map;
      libRef.current = L;
      setReady(true);
    }
    void init();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markers.clear();
    };
  }, []);

  // Busca as posições a cada 15 s
  useEffect(() => {
    let stopped = false;
    async function load() {
      try {
        const res = await fetch("/api/demo/boston", { cache: "no-store" });
        const json = (await res.json()) as Payload & { error?: string };
        if (stopped) return;
        if (!res.ok)
          throw new Error(json.error ?? "Falha ao buscar as posições.");
        setData(json);
        setError(null);
      } catch (err) {
        if (!stopped)
          setError(
            err instanceof Error ? err.message : "Falha ao buscar as posições.",
          );
      }
    }
    void load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, []);

  // Desenha e move os marcadores
  useEffect(() => {
    const map = mapRef.current;
    const L = libRef.current;
    if (!ready || !map || !L || !data) return;
    const markers = markersRef.current;
    const seen = new Set<string>();

    for (const v of data.vehicles) {
      seen.add(v.id);
      const text = `Ônibus ${v.label}${v.routeId ? ` · linha ${v.routeId}` : ""}${
        v.speedKmh !== null ? ` · ${v.speedKmh} km/h` : ""
      }`;
      const existing = markers.get(v.id);
      if (existing) {
        existing.setLatLng([v.latitude, v.longitude]);
        const content = existing.getPopup()?.getContent();
        if (content instanceof HTMLElement) content.textContent = text;
      } else {
        const el = document.createElement("div");
        el.className =
          "flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-red-600 text-base shadow-lg";
        el.textContent = "🚌";
        const popup = document.createElement("div");
        popup.textContent = text;
        const marker = L.marker([v.latitude, v.longitude], {
          icon: L.divIcon({
            html: el,
            className: "",
            iconSize: [32, 32],
            iconAnchor: [16, 16],
          }),
        })
          .bindPopup(popup, { offset: [0, -12] })
          .addTo(map);
        markers.set(v.id, marker);
      }
    }
    for (const [id, marker] of markers) {
      if (!seen.has(id)) {
        marker.remove();
        markers.delete(id);
      }
    }
  }, [ready, data]);

  return (
    <div className="mt-3">
      <div
        ref={containerRef}
        className="h-[60dvh] min-h-80 w-full rounded-2xl"
      />
      <p role="status" className="mt-2 text-xs text-muted">
        {error
          ? `Não foi possível atualizar: ${error}`
          : data
            ? `${data.vehicles.length} ônibus · fonte: ${data.source} · atualizado às ${new Date(data.fetchedAt).toLocaleTimeString("pt-BR")}`
            : "Carregando posições..."}
      </p>
    </div>
  );
}
