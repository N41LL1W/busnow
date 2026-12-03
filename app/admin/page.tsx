import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { landingPath } from "@/lib/permissions";

// /admin leva cada perfil à sua tela inicial
async function Go(): Promise<null> {
  const admin = await requireAdmin();
  redirect(landingPath(admin.role));
}

export default function AdminHome() {
  return (
    <Suspense fallback={null}>
      <Go />
    </Suspense>
  );
}
