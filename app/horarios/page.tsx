import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { getCurrentFares } from "@/lib/fares";
import { formatMoney } from "@/lib/fares-rules";
import { getHolidays } from "@/lib/holidays";
import { getTimetables } from "@/lib/timetable";
import { Timetable } from "./timetable";

export const metadata: Metadata = {
  title: "Horários",
  description: "Horários dos circulares, ponto a ponto.",
};

// Componente de SERVIDOR: busca no banco e entrega os dados à tela
async function TimetableSection() {
  const [lines, holidays] = await Promise.all([getTimetables(), getHolidays()]);
  return <Timetable lines={lines} holidays={holidays} />;
}

async function FaresSection() {
  const groups = await getCurrentFares();
  if (groups.length === 0) return null;
  return (
    <section aria-labelledby="tarifas" className="mt-8 rounded-2xl bg-card-2 p-4">
      <h2 id="tarifas" className="text-lg font-bold">
        Tarifas em vigor
      </h2>
      <div className="mt-3 space-y-3">
        {groups.map((group) => (
          <div key={group.scope}>
            <h3 className="text-sm font-semibold">{group.scope}</h3>
            <ul className="mt-1 text-sm text-muted">
              {group.items.map((item) => (
                <li key={item.kind}>
                  {item.label}: <strong>{formatMoney(item.amountCents)}</strong>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function HorariosPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-bold">Horários</h1>
        <p className="mt-1 text-sm text-muted">
          Escolha a linha, o dia e o ponto onde você espera.
        </p>

        <div className="mt-5">
          <Suspense
            fallback={
              <div className="space-y-3" aria-hidden="true">
                <div className="h-12 animate-pulse rounded-xl bg-card-2" />
                <div className="h-12 animate-pulse rounded-xl bg-card-2" />
                <div className="h-64 animate-pulse rounded-2xl bg-card-2" />
              </div>
            }
          >
            <TimetableSection />
          </Suspense>
        </div>

        <Suspense fallback={null}>
          <FaresSection />
        </Suspense>
      </div>
    </AppShell>
  );
}
