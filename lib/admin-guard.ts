import { redirect } from "next/navigation";
import { getCurrentAdmin, type AdminUser } from "@/lib/auth";
import { can, type Permission } from "@/lib/permissions";

// Para usar no começo de cada tela e ação do painel: sem login, vai para a
// entrada. Com a permissão informada, quem não a tem vai para a página de aviso.
export async function requireAdmin(
  permission?: Permission
): Promise<AdminUser> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  if (permission && !can(admin.role, permission)) {
    redirect("/admin/sem-permissao");
  }
  return admin;
}
