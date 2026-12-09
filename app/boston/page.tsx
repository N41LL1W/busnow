import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { BostonMap } from "./boston-map";

export const metadata: Metadata = {
  title: "Ônibus de Boston (demonstração)",
  robots: { index: false },
};

export default function BostonPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
        <h1 className="text-xl font-bold">
          Ônibus de Boston ao vivo (demonstração)
        </h1>
        <p className="mt-1 text-sm text-muted">
          Posições reais de ônibus de Boston (EUA), vindas da API pública da
          MBTA. É uma demonstração técnica de como o BusNow recebe dados de uma
          fonte externa; não são os ônibus de Brodowski, que continuam no mapa
          principal.
        </p>
        <BostonMap />
      </div>
    </AppShell>
  );
}
