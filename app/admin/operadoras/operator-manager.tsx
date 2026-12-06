"use client";

import { useActionState, useEffect, useRef } from "react";
import type { AttachmentItem } from "@/lib/attachments";
import { AttachmentPanel } from "../anexos/attachment-panel";
import type { FormState } from "../form-state";
import { deleteOperatorAction, saveLineRulesAction, saveOperatorAction } from "./actions";

export type OperatorRow = {
  id: number;
  name: string;
  cnpj: string; // já formatado ou ""
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  contractNumber: string;
  contractStart: string; // aaaa-mm-dd ou ""
  contractEnd: string;
  notes: string;
  contractLabel: string; // texto pronto: "até 31/12/2026" etc.
  files: AttachmentItem[];
};

export type LineRuleRow = {
  id: number;
  label: string;
  operatorId: number | null;
  startsOn: string;
  endsOn: string;
};

const inputClass = "mt-1 w-full rounded bg-slate-900 px-3 py-2 text-white";

function Feedback({ state }: { state: FormState }) {
  return (
    <>
      {state?.error && (
        <p role="alert" className="text-sm text-red-400">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm text-emerald-400">
          Salvo.
        </p>
      )}
    </>
  );
}

function OperatorForm({ operator }: { operator?: OperatorRow }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveOperatorAction, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && !operator) formRef.current?.reset();
  }, [state, operator]);

  return (
    <form ref={formRef} action={action} className="space-y-3">
      {operator && <input type="hidden" name="id" value={operator.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm text-slate-300 sm:col-span-2">
          Nome da empresa
          <input name="name" required maxLength={100} defaultValue={operator?.name} className={inputClass} />
        </label>
        <label className="block text-sm text-slate-300">
          CNPJ
          <input name="cnpj" defaultValue={operator?.cnpj} placeholder="00.000.000/0000-00" className={inputClass} />
        </label>
        <label className="block text-sm text-slate-300">
          Número do contrato
          <input name="contractNumber" maxLength={60} defaultValue={operator?.contractNumber} className={inputClass} />
        </label>
        <label className="block text-sm text-slate-300">
          Início do contrato
          <input type="date" name="contractStart" defaultValue={operator?.contractStart} className={inputClass} />
        </label>
        <label className="block text-sm text-slate-300">
          Fim do contrato
          <input type="date" name="contractEnd" defaultValue={operator?.contractEnd} className={inputClass} />
        </label>
        <label className="block text-sm text-slate-300">
          Contato (nome)
          <input name="contactName" maxLength={100} defaultValue={operator?.contactName} className={inputClass} />
        </label>
        <label className="block text-sm text-slate-300">
          Telefone
          <input name="contactPhone" maxLength={40} defaultValue={operator?.contactPhone} className={inputClass} />
        </label>
        <label className="block text-sm text-slate-300 sm:col-span-2">
          E-mail
          <input type="email" name="contactEmail" maxLength={120} defaultValue={operator?.contactEmail} className={inputClass} />
        </label>
        <label className="block text-sm text-slate-300 sm:col-span-2">
          Observações
          <textarea name="notes" rows={2} maxLength={500} defaultValue={operator?.notes} className={inputClass} />
        </label>
      </div>
      <Feedback state={state} />
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-blue-600 px-5 py-2 font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Salvando..." : operator ? "Salvar alterações" : "Cadastrar operadora"}
      </button>
    </form>
  );
}

function LineRulesForm({
  line,
  operators,
}: {
  line: LineRuleRow;
  operators: { id: number; name: string }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveLineRulesAction, null);

  return (
    <form action={action} className="space-y-3 rounded-lg bg-slate-800 p-4">
      <input type="hidden" name="lineId" value={line.id} />
      <p className="font-semibold">{line.label}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm text-slate-300">
          Operadora
          <select name="operatorId" defaultValue={line.operatorId ?? ""} className={inputClass}>
            <option value="">Sem operadora</option>
            {operators.map((operator) => (
              <option key={operator.id} value={operator.id}>
                {operator.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm text-slate-300">
          Vale a partir de
          <input type="date" name="startsOn" defaultValue={line.startsOn} className={inputClass} />
        </label>
        <label className="block text-sm text-slate-300">
          Vale até
          <input type="date" name="endsOn" defaultValue={line.endsOn} className={inputClass} />
        </label>
      </div>
      <Feedback state={state} />
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Salvando..." : "Salvar linha"}
      </button>
    </form>
  );
}

export function OperatorManager({
  operators,
  lineRules,
}: {
  operators: OperatorRow[];
  lineRules: LineRuleRow[];
}) {
  return (
    <div className="mt-6 space-y-8">
      <section aria-labelledby="nova" className="rounded-lg bg-slate-800 p-5">
        <h2 id="nova" className="mb-3 font-semibold">
          Nova operadora
        </h2>
        <OperatorForm />
      </section>

      <section aria-labelledby="lista">
        <h2 id="lista" className="mb-3 font-semibold">
          Operadoras cadastradas
        </h2>
        {operators.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhuma operadora cadastrada ainda.</p>
        ) : (
          <ul className="space-y-2">
            {operators.map((operator) => (
              <li key={operator.id} className="rounded-lg bg-slate-800 p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold">{operator.name}</p>
                    <p className="text-xs text-slate-400">
                      {operator.cnpj || "sem CNPJ"} · contrato {operator.contractLabel}
                    </p>
                  </div>
                  <form action={deleteOperatorAction}>
                    <input type="hidden" name="id" value={operator.id} />
                    <button
                      type="submit"
                      aria-label={`Excluir ${operator.name}`}
                      className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Excluir
                    </button>
                  </form>
                </div>
                <div className="mt-3 rounded bg-slate-900 p-3">
                  <p className="mb-2 text-sm font-semibold">Contrato (PDF)</p>
                  <AttachmentPanel
                    ownerType="operator"
                    ownerId={operator.id}
                    items={operator.files}
                    accept="application/pdf"
                    hint="Somente PDF, até 4 MB. Visível só para quem está no painel."
                  />
                </div>
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm text-blue-300">Editar dados</summary>
                  <div className="mt-3">
                    <OperatorForm operator={operator} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="linhas">
        <h2 id="linhas" className="font-semibold">
          Operadora e vigência de cada linha
        </h2>
        <p className="mb-3 mt-1 text-sm text-slate-400">
          Fora do período de vigência a linha deixa de aparecer para o
          passageiro. Deixe as datas em branco para não ter limite.
        </p>
        <div className="space-y-3">
          {lineRules.map((line) => (
            <LineRulesForm
              key={line.id}
              line={line}
              operators={operators.map((o) => ({ id: o.id, name: o.name }))}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
