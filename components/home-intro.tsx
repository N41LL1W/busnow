import Link from "next/link";
import { getSettings } from "@/lib/settings";

// Faixa de boas-vindas da tela inicial. No estilo "clean" é discreta; no
// "bold" vira um banner na cor da marca (veja .ui-intro em globals.css).
export async function HomeIntro({ simulated }: { simulated: boolean }) {
  const settings = await getSettings();
  const place = [settings.cityName, settings.stateCode]
    .filter(Boolean)
    .join(" - ");
  const subtitle = place
    ? `${place} · acompanhe os circulares em tempo real`
    : settings.tagline || "Acompanhe os ônibus em tempo real";

  return (
    <div className="mx-auto max-w-7xl px-4 pt-3 sm:px-6">
      <section
        aria-labelledby="intro-title"
        className="ui-intro px-1 py-2 sm:px-2 [[data-style=bold]_&]:px-5 [[data-style=bold]_&]:py-5 sm:[[data-style=bold]_&]:px-8 sm:[[data-style=bold]_&]:py-7"
      >
        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <span className="ui-chip">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${simulated ? "bg-amber-400" : "animate-pulse bg-emerald-400"}`}
              />
              {simulated ? "Demonstração · posições simuladas" : "Ao vivo"}
            </span>
            <h1
              id="intro-title"
              className="mt-2 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl [[data-style=bold]_&]:text-3xl sm:[[data-style=bold]_&]:text-4xl"
            >
              Onde está o seu ônibus?
            </h1>
            <p className="ui-intro-sub mt-1 text-sm text-muted sm:text-base">
              {subtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a href="#meu-ponto" className="ui-btn ui-btn-primary">
              Meu ponto
            </a>
            <Link href="/horarios" className="ui-btn ui-btn-outline">
              Ver horários
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
