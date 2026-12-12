import type { Metadata } from "next";
import { Suspense } from "react";
import { getCurrentAdmin } from "@/lib/auth";
import { can, ROLES } from "@/lib/permissions";
import { AdminNav, type NavGroup } from "./admin-nav";
import { logoutAction } from "./actions";

export const metadata: Metadata = {
  title: "Painel",
  robots: { index: false, follow: false },
};

// Monta o menu só com o que o perfil da pessoa pode abrir
async function AdminShell({ children }: { children: React.ReactNode }) {
  const admin = await getCurrentAdmin();
  // Sem login (tela de entrada): sem menu
  if (!admin) return <>{children}</>;

  const groups: NavGroup[] = [];

  if (can(admin.role, "content.write")) {
    groups.push({
      title: "Operação",
      items: [
        { href: "/admin/linhas", label: "Linhas", icon: "🚌" },
        { href: "/admin/horarios", label: "Horários", icon: "🕒" },
        { href: "/admin/cadastros", label: "Cadastros", icon: "🗂️" },
        { href: "/admin/feriados", label: "Feriados", icon: "📅" },
        { href: "/admin/tarifas", label: "Tarifas", icon: "💲" },
        { href: "/admin/operadoras", label: "Operadoras", icon: "🏢" },
      ],
    });
    groups.push({
      title: "Passageiros",
      items: [
        { href: "/admin/avisos", label: "Avisos", icon: "📣" },
        { href: "/admin/ocorrencias", label: "Ocorrências", icon: "⚠️" },
        { href: "/admin/fotos", label: "Fotos", icon: "📷" },
        { href: "/admin/qrcodes", label: "QR Codes", icon: "▦" },
      ],
    });
  } else {
    groups.push({
      title: "Passageiros",
      items: [{ href: "/admin/qrcodes", label: "QR Codes", icon: "▦" }],
    });
  }

  const analysis = [
    { href: "/admin/relatorios", label: "Relatórios", icon: "📊" },
    { href: "/admin/dados", label: "Dados", icon: "💾" },
  ];
  if (can(admin.role, "audit.view")) {
    analysis.push({ href: "/admin/auditoria", label: "Atividades", icon: "🧾" });
  }
  groups.push({ title: "Análise", items: analysis });

  const system = [];
  if (can(admin.role, "settings.write")) {
    system.push({ href: "/admin/aparencia", label: "Aparência", icon: "🎨" });
  }
  if (can(admin.role, "audit.view")) {
    system.push({ href: "/admin/integracao", label: "Integração", icon: "🔌" });
  }
  if (can(admin.role, "settings.write")) {
    system.push({ href: "/admin/fontes-externas", label: "Fonte externa", icon: "🌎" });
  }
  if (can(admin.role, "users.view")) {
    system.push({ href: "/admin/usuarios", label: "Usuários", icon: "👥" });
  }
  if (system.length > 0) groups.push({ title: "Sistema", items: system });

  groups.push({
    title: "Minha conta",
    items: [
      { href: "/admin/senha", label: "Senha", icon: "🔑" },
      { href: "/admin/seguranca", label: "Segurança", icon: "🛡️" },
    ],
  });

  return (
    <div className="min-h-dvh bg-slate-900 lg:flex">
      <AdminNav
        groups={groups}
        userName={admin.name}
        roleLabel={ROLES[admin.role]}
        logout={logoutAction}
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Suspense: descobrir quem está logado depende do pedido de cada pessoa
    <Suspense fallback={<div className="min-h-dvh bg-slate-900" />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
