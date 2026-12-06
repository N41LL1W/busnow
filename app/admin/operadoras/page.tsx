import { asc } from "drizzle-orm";
import { Suspense } from "react";
import { db } from "@/db";
import { lines, operators } from "@/db/schema";
import { getAttachmentItems } from "@/lib/attachments";
import { requireAdmin } from "@/lib/admin-guard";
import { formatCnpj } from "@/lib/cnpj";
import { brDate } from "@/lib/date-input";
import { getSaoPauloDateKey } from "@/lib/time";
import { OperatorManager, type LineRuleRow, type OperatorRow } from "./operator-manager";

function contractLabel(start: string | null, end: string | null, today: string): string {
  if (!start && !end) return "sem datas";
  const period = `${start ? brDate(start) : "?"} a ${end ? brDate(end) : "sem fim"}`;
  if (end && end < today) return `${period} (VENCIDO)`;
  return period;
}

async function Gate() {
  await requireAdmin("content.write");
  const [operatorRows, lineRows] = await Promise.all([
    db.select().from(operators).orderBy(asc(operators.name)),
    db.select().from(lines).orderBy(asc(lines.code)),
  ]);

  const files = await getAttachmentItems("operator", operatorRows.map((o) => o.id));
  const today = getSaoPauloDateKey();
  const rows: OperatorRow[] = operatorRows.map((o) => ({
    id: o.id,
    name: o.name,
    cnpj: o.cnpj ? formatCnpj(o.cnpj) : "",
    contactName: o.contactName ?? "",
    contactPhone: o.contactPhone ?? "",
    contactEmail: o.contactEmail ?? "",
    contractNumber: o.contractNumber ?? "",
    contractStart: o.contractStart ?? "",
    contractEnd: o.contractEnd ?? "",
    notes: o.notes ?? "",
    contractLabel: contractLabel(o.contractStart, o.contractEnd, today),
    files: files.get(o.id) ?? [],
  }));

  const rules: LineRuleRow[] = lineRows.map((line) => ({
    id: line.id,
    label: `${line.code} · ${line.name}`,
    operatorId: line.operatorId,
    startsOn: line.startsOn ?? "",
    endsOn: line.endsOn ?? "",
  }));

  return <OperatorManager operators={rows} lineRules={rules} />;
}

export default function OperatorsPage() {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-28 text-white sm:p-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold">Operadoras e vigência</h1>
        <p className="mt-1 text-sm text-slate-400">
          Empresas que operam as linhas, dados do contrato e o período em que
          cada linha vale.
        </p>
        <Suspense fallback={<div className="mt-6 h-72 animate-pulse rounded-lg bg-slate-800" />}>
          <Gate />
        </Suspense>
      </div>
    </main>
  );
}
