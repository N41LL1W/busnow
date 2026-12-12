import { Suspense } from "react";
import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { DesktopNav } from "./nav-links";
import { ThemeToggle } from "./theme-toggle";

export async function SiteHeader() {
  const settings = await getSettings();
  const place = [settings.cityName, settings.stateCode]
    .filter(Boolean)
    .join(" - ");
  const subtitle = place || settings.tagline;

  return (
    <header className="ui-header">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          {settings.hasLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/logo?v=${settings.logoVersion}`}
              alt={`Logotipo de ${settings.serviceName}`}
              className="h-10 w-auto max-w-32 rounded-md object-contain"
            />
          ) : (
            <span
              aria-hidden="true"
              className="ui-mark flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--r-ctl)] text-lg font-bold"
            >
              {settings.serviceName.slice(0, 1).toUpperCase()}
            </span>
          )}
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-base font-extrabold tracking-tight">
              {settings.serviceName}
            </span>
            {subtitle && (
              <span className="ui-header-sub block truncate text-xs">
                {subtitle}
              </span>
            )}
          </span>
        </Link>

        <div className="flex items-center gap-1">
          {/* Suspense: o link ativo depende da rota aberta */}
          <Suspense fallback={null}>
            <DesktopNav />
          </Suspense>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
