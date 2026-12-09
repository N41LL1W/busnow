import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getCurrentAdmin } from "@/lib/auth";
import { can, ROLES } from "@/lib/permissions";
import { logoutAction } from "./actions";

export const metadata: Metadata = {
  title: "Painel",
  robots: { index: false, follow: false },
};

async function AdminBar() {
  const admin = await getCurrentAdmin();
  if (!admin) return null;

  return (
    <nav
      aria-label="Menu do painel"
      className="fixed bottom-3 left-1/2 print:hidden z-2000 flex max-w-[95vw] -translate-x-1/2 flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-2xl bg-slate-900/95 px-4 py-2 text-xs text-white shadow-lg"
    >
      <span className="text-slate-400">
        {admin.name} ({ROLES[admin.role]})
      </span>
      {can(admin.role, "content.write") && (
        <>
          <Link href="/admin/linhas" className="text-blue-300">
            Linhas
          </Link>
          <Link href="/admin/horarios" className="text-blue-300">
            Horários
          </Link>
          <Link href="/admin/cadastros" className="text-blue-300">
            Cadastros
          </Link>
          <Link href="/admin/feriados" className="text-blue-300">
            Feriados
          </Link>
          <Link href="/admin/avisos" className="text-blue-300">
            Avisos
          </Link>
          <Link href="/admin/tarifas" className="text-blue-300">
            Tarifas
          </Link>
          <Link href="/admin/operadoras" className="text-blue-300">
            Operadoras
          </Link>
          <Link href="/admin/ocorrencias" className="text-blue-300">
            Ocorrências
          </Link>
          <Link href="/admin/fotos" className="text-blue-300">
            Fotos
          </Link>
        </>
      )}
      {can(admin.role, "settings.write") && (
        <Link href="/admin/aparencia" className="text-blue-300">
          Aparência
        </Link>
      )}
      <Link href="/admin/qrcodes" className="text-blue-300">
        QR Codes
      </Link>
      <Link href="/admin/relatorios" className="text-blue-300">
        Relatórios
      </Link>
      <Link href="/admin/dados" className="text-blue-300">
        Dados
      </Link>
      {can(admin.role, "audit.view") && (
        <Link href="/admin/integracao" className="text-blue-300">
          Integração
        </Link>
      )}
      {can(admin.role, "settings.write") && (
        <Link href="/admin/fontes-externas" className="text-blue-300">
          Fonte externa
        </Link>
      )}
      {can(admin.role, "audit.view") && (
        <Link href="/admin/auditoria" className="text-blue-300">
          Atividades
        </Link>
      )}
      {can(admin.role, "users.view") && (
        <Link href="/admin/usuarios" className="text-blue-300">
          Usuários
        </Link>
      )}
      <Link href="/admin/senha" className="text-blue-300">
        Senha
      </Link>
      <Link href="/admin/seguranca" className="text-blue-300">
        Segurança
      </Link>
      <Link href="/" target="_blank" className="text-blue-300">
        Ver o app
      </Link>
      <form action={logoutAction}>
        <button type="submit" className="text-red-300">
          Sair
        </button>
      </form>
    </nav>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      {/* Espaço para a barra fixa do painel não cobrir o fim da página */}
      <div aria-hidden="true" className="h-24 bg-slate-900 print:hidden" />
      {/* Suspense: descobrir quem está logado depende do pedido de cada pessoa */}
      <Suspense fallback={null}>
        <AdminBar />
      </Suspense>
    </>
  );
}