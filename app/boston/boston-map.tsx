"use client";

import { useEffect, useRef, useState } from "react";
import type { LayerGroup, Map as LeafletMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import type {
  ArrivalInfo,
  ExternalVehicle,
  RouteInfo,
  StopInfo,
} from "@/lib/external-source-rules";

const BOSTON_CENTER: [number, number] = [42.3601, -71.0589];
const REFRESH_MS = 15_000;

type Payload = {
  source: string;
  fetchedAt: string;
  vehicles: ExternalVehicle[];
};
type Detail = { shapes: [number, number][][]; stops: StopInfo[] };

// Escreve as próximas chegadas dentro do balão de um ponto
async function showArrivals(stopId: string, target: HTMLElement) {
  target.textContent = "Buscando previsões...";
  try {
    const res = await fetch(
      `/api/demo/boston/previsao?stop=${encodeURIComponent(stopId)}`,
      { cache: "no-store" },
    );
    if (!res.ok) throw new Error("falha");
    const data = (await res.json()) as { arrivals: ArrivalInfo[] };
    target.replaceChildren();
    if (data.arrivals.length === 0) {
      target.textContent = "Nenhuma previsão no momento.";
      return;
    }
    for (const arrival of data.arrivals) {
      const row = document.createElement("div");
      row.textContent = `${arrival.routeId ? `Linha ${arrival.routeId}: ` : ""}${
        arrival.minutes === 0 ? "chegando" : `${arrival.minutes} min`
      }${arrival.status ? ` (${arrival.status})` : ""}`;
      target.append(row);
    }
  } catch {
    target.textContent = "Não foi possível obter a previsão.";
  }
}

export function BostonMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<Map<string, Marker>>(new Map());
  const routeLayerRef = useRef<LayerGroup | null>(null);
  const libRef = useRef<typeof import("leaflet") | null>(null);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [routeId, setRouteId] = useState("");
  // Trajeto e pontos já carregados, guardados com o id da linha a que pertencem
  const [loaded, setLoaded] = useState<{
    id: string;
    detail: Detail | null;
  } | null>(null);
  const detail = routeId && loaded?.id === routeId ? loaded.detail : null;
  const loading = Boolean(routeId) && loaded?.id !== routeId;
  const detailNote = loading
    ? "Carregando trajeto e pontos..."
    : routeId && !detail
      ? "Não foi possível carregar o trajeto e os pontos desta linha."
      : detail && detail.shapes.length === 0 && detail.stops.length === 0
        ? "A fonte não devolveu trajeto nem pontos para esta linha."
        : detail && detail.shapes.length === 0
          ? "A fonte não devolveu o desenho do trajeto; mostrando só os pontos."
          : null;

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
      routeLayerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      libRef.current = L;
      setReady(true);
    }
    void init();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      markers.clear();
    };
  }, []);

  // Lista de linhas (uma vez)
  useEffect(() => {
    let stopped = false;
    fetch("/api/demo/boston/rotas", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("falha"))))
      .then((json: { routes: RouteInfo[] }) => {
        if (!stopped) setRoutes(json.routes);
      })
      .catch(() => {
        if (!stopped) setRoutes([]);
      });
    return () => {
      stopped = true;
    };
  }, []);

  // Trajeto e pontos da linha escolhida
  useEffect(() => {
    if (!routeId) return;
    let stopped = false;
    fetch(`/api/demo/boston/detalhe?id=${encodeURIComponent(routeId)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("falha"))))
      .then((json: Detail) => {
        if (!stopped) setLoaded({ id: routeId, detail: json });
      })
      .catch(() => {
        if (!stopped) setLoaded({ id: routeId, detail: null });
      });
    return () => {
      stopped = true;
    };
  }, [routeId]);

  // Busca as posições a cada 15 s (só da linha escolhida, se houver)
  useEffect(() => {
    let stopped = false;
    async function load() {
      try {
        const query = routeId ? `?route=${encodeURIComponent(routeId)}` : "";
        const res = await fetch(`/api/demo/boston${query}`, {
          cache: "no-store",
        });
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
  }, [routeId]);

  // Desenha trajeto e pontos
  useEffect(() => {
    const L = libRef.current;
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!ready || !L || !map || !layer) return;
    layer.clearLayers();
    if (!detail) return;

    const color =
      routes.find((route) => route.id === routeId)?.color ?? "#2563eb";
    const bounds = L.latLngBounds([]);

    // O trajeto é só desenho: não captura cliques, para nunca cobrir um ponto
    for (const shape of detail.shapes) {
      const line = L.polyline(shape, {
        color,
        weight: 5,
        opacity: 0.7,
        interactive: false,
      }).addTo(layer);
      bounds.extend(line.getBounds());
    }

    // Pontos em uma camada própria, sempre acima do trajeto
    if (!map.getPane("stops")) map.createPane("stops").style.zIndex = "450";
    const stopRenderer = L.svg({ pane: "stops" });
    for (const stop of detail.stops) {
      const box = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = stop.name;
      const arrivals = document.createElement("div");
      box.append(title, arrivals);
      const marker = L.circleMarker([stop.latitude, stop.longitude], {
        renderer: stopRenderer,
        radius: 8,
        color: "#ffffff",
        weight: 2,
        fillColor: color,
        fillOpacity: 1,
        interactive: true,
        bubblingMouseEvents: false,
      })
        .bindPopup(box)
        .bindTooltip(stop.name, { direction: "top", offset: [0, -6] })
        .addTo(layer);
      marker.on("popupopen", () => void showArrivals(stop.id, arrivals));
      bounds.extend([stop.latitude, stop.longitude]);
    }
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [30, 30] });
  }, [ready, detail, routeId, routes]);

  // Desenha e move os ônibus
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
          zIndexOffset: 1000,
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
      <label className="block text-sm text-muted">
        Linha
        <select
          value={routeId}
          onChange={(event) => setRouteId(event.target.value)}
          className="mt-1 block w-full rounded border border-line bg-card px-3 py-2 text-ink sm:w-96"
        >
          <option value="">Todas as linhas (amostra de ônibus)</option>
          {routes.map((route) => (
            <option key={route.id} value={route.id}>
              {route.shortName || route.id}
              {route.longName ? ` — ${route.longName}` : ""}
            </option>
          ))}
        </select>
      </label>
      {detailNote && <p className="mt-2 text-xs text-muted">{detailNote}</p>}
      <div
        ref={containerRef}
        className="mt-2 h-[60dvh] min-h-80 w-full rounded-2xl"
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
