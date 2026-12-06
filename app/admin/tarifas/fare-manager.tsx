"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "../form-state";
import { createFareAction, deleteFareAction } from "./actions";

export type FareRow = {
  id: number;
  scope: string;
  label: string;
  amount: string;
  startsOn: string; // já em dd/mm/aaaa
  endsOn: string | null;
  status: "vigente" | "futura" | "encerrada";
};

const inputClass = "mt-1 w-full rounded bg-slate-900 px-3 py-2 text-white";

const STATUS = {
  vigente: { text: "Em vigor", style: "bg-emerald-900 text-emerald-200" },
  futura: { text: "Futura", style: "bg-blue-900 text-blue-200" },
  encerrada: { text: "Encerrada", style: "bg-slate-700 text-slate-300" },
} as const;

function NewFareForm({ lines }: { lines: { id: number; label: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createFareAction, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-4 rounded-lg bg-slate-800 p-5">
      <h2 className="font-semibold">Nova tarifa</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm text-slate-300">
          Vale para
          <select name="lineId" defaultValue="" className={inputClass}>
            <option value="">Todas as linhas</option>
            {lines.map((line) => (
              <option key={line.id} value={line.id}>
                {line.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm text-slate-300">
          Tipo
          <select name="kind" defaultValue="full" className={inputClass}>
            <option value="full">Inteira</option>
            <option value="student">Estudante</option>
            <option value="senior">Idoso</option>
          </select>
        </label>
        <label className="block text-sm text-slate-300">
          Valor (R$)
          <input name="amount" required inputMode="decimal" placeholder="4,50 (0 = gratuito)" className={inputClass} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm text-slate-300">
            Início
            <input type="date" name="startsOn" required className={inputClass} />
          </label>
          <label className="block text-sm text-slate-300">
            Fim (opcional)
            <input type="date" name="endsOn" className={inputClass} />
          </label>
        </div>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-red-400">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm text-emerald-400">
          Tarifa cadastrada.
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-blue-600 px-5 py-2 font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Salvando..." : "Cadastrar tarifa"}
      </button>
    </form>
  );
}

export function FareManager({
  rows,
  lines,
}: {
  rows: FareRow[];
  lines: { id: number; label: string }[];
}) {
  return (
    <div className="mt-6 space-y-6">
      <NewFareForm lines={lines} />

      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">Nenhuma tarifa cadastrada ainda.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className={`flex items-center gap-3 rounded-lg bg-slate-800 px-4 py-3 ${
                row.status === "encerrada" ? "opacity-60" : ""
              }`}
            >
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-semibold">
                  {row.label}: {row.amount}{" "}
                  <span className={`ml-1 rounded px-2 py-0.5 text-xs font-normal ${STATUS[row.status].style}`}>
                    {STATUS[row.status].text}
                  </span>
                </span>
                <span className="block text-xs text-slate-400">
                  {row.scope} · a partir de {row.startsOn}
                  {row.endsOn ? ` até ${row.endsOn}` : " (sem fim)"}
                </span>
              </span>
              <form action={deleteFareAction}>
                <input type="hidden" name="id" value={row.id} />
                <button
                  type="submit"
                  aria-label={`Excluir tarifa ${row.label} de ${row.scope}`}
                  className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Excluir
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
