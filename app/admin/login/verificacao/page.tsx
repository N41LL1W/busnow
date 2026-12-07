import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getChallenge } from "@/lib/two-factor";
import { VerificationForm } from "./verification-form";

async function Gate() {
  if (!(await getChallenge())) redirect("/admin/login");
  return <VerificationForm />;
}

export default function VerificationPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-900 p-4 text-white">
      <Suspense fallback={null}>
        <Gate />
      </Suspense>
    </main>
  );
}
