"use client";

import { useActionState, useEffect, useRef } from "react";
import type { AttachmentItem } from "@/lib/attachments";
import { AttachmentPanel } from "../anexos/attachment-panel";
import type { FormState } from "../form-state";
import { createIncidentAction, deleteIncidentAction, resolveIncidentAction } from "./actions";

export type IncidentRow = {
  id: number;
  kindLabel: string;
  when: string;
  line: string;
  vehicle: string;
  description: string;
  resolved: boolean;
  resolvedLabel: string;
  resolution: string;
  files: AttachmentItem[];
};

const inputClass = "mt-1 w-full rounded bg-slate-900 px-3 py-2 text-white";

export function IncidentManager({
  incidents,
  lines,
  kinds,
  nowLocal,
}: {
  incidents: IncidentRow[];
  lines: { id: number; label: string }[];
  kinds: { value: string; label: string }[];
  nowLocal: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createIncidentAction, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <div className="mt-6 space-y-8">
      <section aria-labelledby="nova" className="rounded-lg bg-slate-800 p-5">
        <h2 id="nova" className="mb-3 font-semibold">
          Registrar ocorrência
        </h2>
        <form ref={formRef} action={action} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">
              Tipo
              <select name="kind" required defaultValue="" className={inputClass}>
                <option value="" disabled>
                  Escolha...
                </option>
                {kinds.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm text-slate-300">
              Quando (horário de Brasília)
              <input type="datetime-local" name="occurredAt" required defaultValue={nowLocal} className={inputClass} />
            </label>
            <label className="block text-sm text-slate-300">
              Linha (opcional)
              <select name="lineId" defaultValue="" className={inputClass}>
                <option value="">Não se aplica</option>
                {lines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm text-slate-300">
              Veículo (opcional)
              <input name="vehicleCode" maxLength={30} className={inputClass} />
            </label>
            <label className="block text-sm text-slate-300 sm:col-span-2">
              Descrição
              <textarea name="description" required rows={3} minLength={5} maxLength={1000} className={inputClass} />
            </label>
          </div>
          {state?.error && (
            <p role="alert" className="text-sm text-red-400">
              {state.error}
            </p>
          )}
          {state?.ok && (
            <p role="status" className="text-sm text-emerald-400">
              Ocorrência registrada.
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="rounded bg-blue-600 px-5 py-2 font-semibold text-white disabled:opacity-50"
          >
            {pending ? "Salvando..." : "Registrar"}
          </button>
        </form>
      </section>

      <section aria-labelledby="lista">
        <h2 id="lista" className="mb-3 font-semibold">
          Ocorrências
        </h2>
        {incidents.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhuma ocorrência registrada.</p>
        ) : (
          <ul className="space-y-2">
            {incidents.map((i) => (
              <li key={i.id} className="rounded-lg bg-slate-800 p-4 text-sm">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {i.kindLabel}{" "}
                      <span
                        className={`ml-1 rounded px-2 py-0.5 text-xs ${
                          i.resolved ? "bg-emerald-900 text-emerald-200" : "bg-amber-900 text-amber-200"
                        }`}
                      >
                        {i.resolved ? "Resolvida" : "Aberta"}
                      </span>
                    </p>
                    <p className="text-xs text-slate-400">
                      {i.when}
                      {i.line && ` · ${i.line}`}
                      {i.vehicle && ` · veículo ${i.vehicle}`}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-slate-200">{i.description}</p>
                    {i.resolved && (
                      <p className="mt-2 text-xs text-slate-400">
                        {i.resolvedLabel}
                        {i.resolution && `: ${i.resolution}`}
                      </p>
                    )}
                  </div>
                  <form action={deleteIncidentAction}>
                    <input type="hidden" name="id" value={i.id} />
                    <button
                      type="submit"
                      aria-label={`Excluir ocorrência ${i.id}`}
                      className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Excluir
                    </button>
                  </form>
                </div>
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs text-blue-300">
                    Documentos e fotos ({i.files.length})
                  </summary>
                  <div className="mt-2">
                    <AttachmentPanel
                      ownerType="incident"
                      ownerId={i.id}
                      items={i.files}
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      hint="PDF, JPG, PNG ou WEBP, até 4 MB. Evite fotos em que pessoas possam ser identificadas."
                    />
                  </div>
                </details>
                {!i.resolved && (
                  <form action={resolveIncidentAction} className="mt-3 flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={i.id} />
                    <input
                      name="resolution"
                      maxLength={500}
                      placeholder="Como foi resolvida (opcional)"
                      aria-label="Como foi resolvida"
                      className="min-w-0 flex-1 rounded bg-slate-900 px-3 py-2 text-white"
                    />
                    <button type="submit" className="rounded bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">
                      Marcar como resolvida
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
