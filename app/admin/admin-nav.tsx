"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export type NavItem = { href: string; label: string; icon: string };
export type NavGroup = { title: string; items: NavItem[] };

type Props = {
  groups: NavGroup[];
  userName: string;
  roleLabel: string;
  logout: () => Promise<void>;
};

// Menu do painel: barra lateral fixa no computador, gaveta no celular.
export function AdminNav({ groups, userName, roleLabel, logout }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Fecha a gaveta ao trocar de página ou apertar Esc
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const panel = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-lg font-bold text-white"
        >
          {userName.trim().charAt(0).toUpperCase() || "A"}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{userName}</p>
          <p className="truncate text-xs text-slate-400">{roleLabel}</p>
        </div>
      </div>

      <nav aria-label="Menu do painel" className="flex-1 overflow-y-auto px-3 py-3">
        {groups.map((group) => (
          <div key={group.title} className="mb-4">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {group.title}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors ${
                        active
                          ? "bg-brand font-semibold text-white"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span aria-hidden="true" className="w-5 text-center text-base">
                        {item.icon}
                      </span>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-2 border-t border-white/10 p-3">
        <Link
          href="/"
          target="_blank"
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-white/10 px-3 text-sm font-medium text-white hover:bg-white/15"
        >
          <span aria-hidden="true">↗</span> Ver o app
        </Link>
        <form action={logout}>
          <button
            type="submit"
            className="flex min-h-11 w-full items-center justify-center rounded-lg px-3 text-sm font-medium text-red-300 hover:bg-red-500/10"
          >
            Sair
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* Celular e tablet: barra no topo com botão de menu */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-white/10 bg-slate-950 px-4 print:hidden lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="admin-drawer"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-white"
        >
          <span aria-hidden="true" className="text-xl leading-none">
            ☰
          </span>
          Menu
        </button>
        <span className="truncate text-sm text-slate-400">{userName}</span>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/60"
          />
          <div
            id="admin-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu do painel"
            className="absolute inset-y-0 left-0 w-[min(20rem,85vw)] bg-slate-950 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar menu"
              className="absolute right-2 top-3 grid size-11 place-items-center rounded-lg text-slate-300 hover:bg-white/10"
            >
              ✕
            </button>
            {panel}
          </div>
        </div>
      )}

      {/* Computador: barra lateral fixa */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-white/10 bg-slate-950 print:hidden lg:block">
        {panel}
      </aside>
    </>
  );
}
