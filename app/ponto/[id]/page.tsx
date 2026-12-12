import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { stopHasPhoto } from "@/lib/attachments";
import { getLinesWithStops } from "@/lib/queries";
import { StopArrivals } from "./stop-arrivals";

export const metadata: Metadata = { title: "Ponto de ônibus" };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const stopId = Number(id);
  if (!Number.isInteger(stopId) || stopId <= 0) notFound();

  const lines = await getLinesWithStops();
  const serving = lines.filter((line) => line.stops.some((s) => s.id === stopId));
  if (serving.length === 0) notFound();

  const stopName = serving[0].stops.find((s) => s.id === stopId)!.name;

  const hasPhoto = await stopHasPhoto(stopId);

  return (
    <>
      <StopArrivals
        stopId={stopId}
        stopName={stopName}
        lines={serving.map((l) => ({ code: l.code, name: l.name, color: l.color }))}
      />
      {hasPhoto && (
        <figure className="mx-auto mt-4 max-w-xl px-4 pb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/stops/${stopId}/photo`}
            alt={`Foto do ponto ${stopName}, para você reconhecer o local`}
            loading="lazy"
            className="w-full rounded-[var(--r-card)] object-cover"
          />
          <figcaption className="mt-1 text-xs text-muted">Foto do ponto</figcaption>
        </figure>
      )}
    </>
  );
}

// Página aberta pelo QR Code da placa do ponto
export default function StopPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div aria-hidden="true" className="mx-auto mt-6 h-48 max-w-xl animate-pulse rounded-[var(--r-card)] bg-card-2" />
        }
      >
        <Content params={params} />
      </Suspense>
    </AppShell>
  );
}
