"use client";

import { useActionState } from "react";
import { cancelChallengeAction, verifyLoginCodeAction } from "../../two-factor-actions";
import type { FormState } from "../../form-state";

export function VerificationForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(verifyLoginCodeAction, null);

  return (
    <div className="w-full max-w-sm space-y-3 rounded-lg bg-slate-800 p-6">
      <form action={action} className="space-y-4">
        <h1 className="text-xl font-bold">Verificação em duas etapas</h1>
        <p className="text-sm text-slate-300">
          Abra o aplicativo autenticador e digite o código de 6 números. Se perdeu o
          aparelho, use um código de recuperação.
        </p>

        <label className="block text-sm text-slate-300">
          Código
          <input
            name="code"
            required
            autoFocus
            autoComplete="one-time-code"
            inputMode="text"
            maxLength={20}
            className="mt-1 w-full rounded bg-slate-900 px-3 py-2 text-lg tracking-widest text-white"
          />
        </label>

        {state?.error && (
          <p role="alert" className="text-sm text-red-400">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded bg-blue-600 px-4 py-2 font-semibold disabled:opacity-50"
        >
          {pending ? "Conferindo..." : "Confirmar"}
        </button>
      </form>
      <form action={cancelChallengeAction}>
        <button type="submit" className="w-full text-sm text-blue-300">
          ← Voltar ao login
        </button>
      </form>
    </div>
  );
}
