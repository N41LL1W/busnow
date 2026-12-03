import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { LineEditor } from "./line-editor";

// Sem login, ninguém vê o editor
async function Guard() {
  await requireAdmin("content.write");
  return <LineEditor />;
}

export default function LinhasPage() {
  return (
    <Suspense fallback={<div className="h-screen bg-slate-900" />}>
      <Guard />
    </Suspense>
  );
}