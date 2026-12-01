"use client";

import { useState, useTransition } from "react";
import { importSchedulesAction, type ImportResult } from "./actions";

export function ImportForm() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, startTransition] = useTransition();

  function run(mode: "preview" | "apply") {
    if (!file) return;
    const data = new FormData();
    data.set("file", file);
    data.set("mode", mode);
    startTransition(async () => {
      try {
        setResult(await importSchedulesAction(data));
      } catch {
        setResult({ error: "Não foi possível processar o arquivo." });
      }
    });
  }

  const preview = result && "ok" in result && !result.applied ? result : null;
  const applied = result && "ok" in result && result.applied ? result : null;

  return (
    <div className="mt-3 space-y-3">
      <input
        type="file"
        accept=".csv,text/csv"
        onChange={(event) => {
          setFile(event.target.files?.[0] ?? null);
          setResult(null);
        }}
        className="block w-full text-sm text-slate-300 file:mr-3 file:rounded file:border-0 file:bg-slate-700 file:px-3 file:py-2 file:text-white"
      />

      <button
        type="button"
        disabled={!file || pending}
        onClick={() => run("preview")}
        className="min-h-11 rounded bg-slate-700 px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Verificando…" : "Verificar arquivo"}
      </button>

      {result && "error" in result && (
        <div role="alert" className="rounded bg-red-950 p-3 text-sm text-red-200">
          <p className="font-semibold">{result.error}</p>
          {result.details && (
            <ul className="mt-2 list-disc pl-5">
              {result.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {preview && (
        <div className="rounded bg-slate-800 p-3 text-sm">
          <p className="font-semibold">
            Arquivo válido: {preview.total} horários. Veja o que vai mudar:
          </p>
          <ul className="mt-2 space-y-1">
            {preview.summary.map((row) => (
              <li key={row.code}>
                Linha {row.code}: {row.before} → {row.after} horários
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-amber-300">
            Os horários atuais dessas linhas serão substituídos. Faça um backup
            antes (veja abaixo).
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={() => run("apply")}
            className="mt-3 min-h-11 rounded bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            Aplicar importação
          </button>
        </div>
      )}

      {applied && (
        <p role="status" className="rounded bg-emerald-950 p-3 text-sm text-emerald-200">
          Importação concluída: {applied.total} horários gravados em{" "}
          {applied.summary.length} linha(s). Registrado em Atividades.
        </p>
      )}
    </div>
  );
}