"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { StoredSource } from "@/lib/external-source";
import type { FormState } from "../form-state";
import { saveSourceAction, testSourceAction, type TestState } from "./actions";

const inputClass = "mt-1 w-full rounded bg-slate-900 px-3 py-2 text-white";

export function SourceForm({
  source,
  encryptionReady,
}: {
  source: StoredSource;
  encryptionReady: boolean;
}) {
  const [saveState, save, saving] = useActionState<FormState, FormData>(
    saveSourceAction,
    null,
  );
  const [testState, test, testing] = useActionState<TestState, FormData>(
    testSourceAction,
    null,
  );

  return (
    <form action={save} className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Fonte externa de posições</h1>
        <p className="mt-2 text-sm text-slate-300">
          Informe aqui a API de onde vêm posições reais de ônibus para a página
          de demonstração{" "}
          <Link href="/boston" target="_blank" className="text-blue-300">
            /boston
          </Link>
          . Isto não altera o mapa de Brodowski nem grava posições no banco. O
          modelo aceito é o da API V3 da MBTA (Boston).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm text-slate-300">
          Nome
          <input
            name="name"
            required
            maxLength={60}
            defaultValue={source.name}
            className={inputClass}
          />
        </label>
        <label className="block text-sm text-slate-300">
          Endereço da API
          <input
            name="baseUrl"
            required
            defaultValue={source.baseUrl}
            placeholder="https://api-v3.mbta.com"
            className={inputClass}
          />
          <span className="mt-1 block text-xs text-slate-500">
            Só https e endereço público (sem IP nem localhost).
          </span>
        </label>
        <label className="block text-sm text-slate-300">
          Linhas (opcional)
          <input
            name="routeFilter"
            defaultValue={source.routeFilter}
            placeholder="1,66"
            className={inputClass}
          />
          <span className="mt-1 block text-xs text-slate-500">
            Rotas separadas por vírgula. Vazio = todas as de ônibus.
          </span>
        </label>
        <label className="block text-sm text-slate-300">
          Quantidade de ônibus
          <input
            name="vehicleLimit"
            type="number"
            min={1}
            max={50}
            defaultValue={source.vehicleLimit}
            className={inputClass}
          />
        </label>
        <label className="block text-sm text-slate-300 sm:col-span-2">
          Chave da API (opcional)
          <input
            name="apiKey"
            type="password"
            autoComplete="off"
            placeholder={
              source.hasApiKey
                ? "Chave salva. Deixe em branco para manter."
                : "Cole a chave, se tiver"
            }
            className={inputClass}
          />
          <span className="mt-1 block text-xs text-slate-500">
            {encryptionReady
              ? "A chave é guardada criptografada e nunca volta para esta tela."
              : "Para guardar uma chave é preciso definir TOTP_ENCRYPTION_KEY no ambiente."}
          </span>
        </label>
        {source.hasApiKey && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" name="removeKey" /> Remover a chave salva
          </label>
        )}
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" name="active" defaultChecked={source.active} />{" "}
          Fonte ativa (a página /boston funciona)
        </label>
      </div>

      {saveState?.error && (
        <p role="alert" className="rounded bg-red-950 p-3 text-sm text-red-200">
          {saveState.error}
        </p>
      )}
      {saveState?.ok && (
        <p
          role="status"
          className="rounded bg-emerald-950 p-3 text-sm text-emerald-200"
        >
          Salvo.
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-blue-600 px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          {saving ? "Salvando..." : "Salvar"}
        </button>
        <button
          type="submit"
          formAction={test}
          disabled={testing}
          className="rounded bg-slate-600 px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          {testing ? "Testando..." : "Testar agora (sem salvar)"}
        </button>
      </div>

      {testState && !testState.ok && (
        <p role="alert" className="rounded bg-red-950 p-3 text-sm text-red-200">
          Teste falhou: {testState.error}
        </p>
      )}
      {testState?.ok && (
        <section role="status" className="rounded-lg bg-slate-800 p-4 text-sm">
          <p className="font-semibold text-emerald-300">
            Funcionou: {testState.count} ônibus recebidos às{" "}
            {new Date(testState.fetchedAt).toLocaleTimeString("pt-BR")}.
          </p>
          {testState.sample.length > 0 && (
            <ul className="mt-2 space-y-1 text-slate-300">
              {testState.sample.map((v) => (
                <li key={v.id}>
                  {v.label}
                  {v.routeId ? ` (linha ${v.routeId})` : ""}:{" "}
                  {v.latitude.toFixed(4)}, {v.longitude.toFixed(4)}
                  {v.speedKmh !== null ? ` · ${v.speedKmh} km/h` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </form>
  );
}
