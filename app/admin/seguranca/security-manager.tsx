"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import type { FormState } from "../form-state";
import {
  confirmSetupAction,
  disableTwoFactorAction,
  regenerateCodesAction,
  startSetupAction,
  type CodesState,
  type SetupState,
} from "../two-factor-actions";

const inputClass = "mt-1 w-full rounded bg-slate-900 px-3 py-2 text-white";

function RecoveryCodes({ codes }: { codes: string[] }) {
  return (
    <div className="rounded border border-amber-500 bg-slate-900 p-4">
      <p className="font-semibold text-amber-300">Guarde estes códigos de recuperação agora</p>
      <p className="mt-1 text-sm text-slate-300">
        Cada um vale uma vez e serve se você perder o celular. Eles não aparecem de novo.
        Guarde em local seguro (não no mesmo celular).
      </p>
      <ul className="mt-3 grid grid-cols-2 gap-1 font-mono text-sm">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
    </div>
  );
}

function Setup() {
  const [start, startAction, starting] = useActionState<SetupState, FormData>(startSetupAction, null);
  const [confirm, confirmAction, confirming] = useActionState<CodesState, FormData>(confirmSetupAction, null);

  if (confirm?.codes) {
    return (
      <div className="space-y-3">
        <p role="status" className="text-sm text-emerald-400">
          Verificação em duas etapas ativada.
        </p>
        <RecoveryCodes codes={confirm.codes} />
      </div>
    );
  }

  if (!start?.qr) {
    return (
      <form action={startAction} className="space-y-3">
        <p className="text-sm text-slate-300">
          Com a verificação ativa, além da senha será pedido um código do aplicativo
          autenticador (Google Authenticator, Microsoft Authenticator, Aegis...).
        </p>
        {start?.error && (
          <p role="alert" className="text-sm text-red-400">
            {start.error}
          </p>
        )}
        <button
          type="submit"
          disabled={starting}
          className="rounded bg-blue-600 px-5 py-2 font-semibold text-white disabled:opacity-50"
        >
          {starting ? "Preparando..." : "Ativar verificação em duas etapas"}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-300">
        <li>Abra o aplicativo autenticador no celular e escolha adicionar conta.</li>
        <li>Leia o QR Code abaixo (ou digite a chave manualmente).</li>
        <li>Digite aqui o código de 6 números que o aplicativo mostrar.</li>
      </ol>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={start.qr} alt="QR Code para o aplicativo autenticador" width={220} height={220} className="rounded bg-white p-2" />
      <p className="text-xs text-slate-400">
        Chave manual: <span className="select-all font-mono text-slate-200">{start.secret}</span>
      </p>
      <form action={confirmAction} className="space-y-3">
        <label className="block text-sm text-slate-300">
          Código de 6 números
          <input name="code" required inputMode="numeric" autoComplete="one-time-code" maxLength={10} className={inputClass} />
        </label>
        {confirm?.error && (
          <p role="alert" className="text-sm text-red-400">
            {confirm.error}
          </p>
        )}
        <button
          type="submit"
          disabled={confirming}
          className="rounded bg-blue-600 px-5 py-2 font-semibold text-white disabled:opacity-50"
        >
          {confirming ? "Conferindo..." : "Confirmar e ativar"}
        </button>
      </form>
    </div>
  );
}

function Enabled({ unusedCodes }: { unusedCodes: number }) {
  const router = useRouter();
  const [regen, regenAction, regenerating] = useActionState<CodesState, FormData>(regenerateCodesAction, null);
  const [off, offAction, disabling] = useActionState<FormState, FormData>(disableTwoFactorAction, null);

  useEffect(() => {
    if (off?.ok) router.refresh();
  }, [off, router]);

  return (
    <div className="space-y-6">
      <p className="text-sm text-emerald-400" role="status">
        Verificação em duas etapas ativa. Códigos de recuperação restantes: {unusedCodes}.
      </p>

      <form action={regenAction} className="space-y-3 rounded bg-slate-900 p-4">
        <p className="font-semibold">Gerar novos códigos de recuperação</p>
        <p className="text-xs text-slate-400">Os códigos antigos deixam de valer.</p>
        <label className="block text-sm text-slate-300">
          Código atual do aplicativo
          <input name="code" required inputMode="numeric" autoComplete="one-time-code" maxLength={20} className={inputClass} />
        </label>
        {regen?.error && (
          <p role="alert" className="text-sm text-red-400">
            {regen.error}
          </p>
        )}
        <button type="submit" disabled={regenerating} className="rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {regenerating ? "Gerando..." : "Gerar novos códigos"}
        </button>
      </form>
      {regen?.codes && <RecoveryCodes codes={regen.codes} />}

      <form action={offAction} className="space-y-3 rounded bg-slate-900 p-4">
        <p className="font-semibold">Desativar a verificação</p>
        <label className="block text-sm text-slate-300">
          Senha
          <input name="password" type="password" required autoComplete="current-password" className={inputClass} />
        </label>
        <label className="block text-sm text-slate-300">
          Código do aplicativo (ou de recuperação)
          <input name="code" required autoComplete="one-time-code" maxLength={20} className={inputClass} />
        </label>
        {off?.error && (
          <p role="alert" className="text-sm text-red-400">
            {off.error}
          </p>
        )}
        <button type="submit" disabled={disabling} className="rounded bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {disabling ? "Desativando..." : "Desativar"}
        </button>
      </form>
    </div>
  );
}

export function SecurityManager({
  enabled,
  configured,
  unusedCodes,
}: {
  enabled: boolean;
  configured: boolean;
  unusedCodes: number;
}) {
  if (!configured && !enabled) {
    return (
      <div className="rounded border border-amber-500 bg-slate-900 p-4 text-sm text-slate-300">
        <p className="font-semibold text-amber-300">Falta uma configuração do servidor</p>
        <p className="mt-2">
          Para guardar o segredo de cada pessoa de forma cifrada, o servidor precisa da
          variável <code>TOTP_ENCRYPTION_KEY</code> (mínimo 32 caracteres). Gere uma assim:
        </p>
        <pre className="mt-2 overflow-x-auto rounded bg-slate-800 p-2 text-xs">
          node -e &quot;console.log(require(&apos;crypto&apos;).randomBytes(32).toString(&apos;base64url&apos;))&quot;
        </pre>
        <p className="mt-2">
          Coloque o resultado no <code>.env.local</code> e nas variáveis de ambiente da Vercel
          (guarde uma cópia em local seguro: se a chave se perder, será preciso refazer a
          verificação de todos), reinicie o servidor e volte aqui.
        </p>
      </div>
    );
  }
  return enabled ? <Enabled unusedCodes={unusedCodes} /> : <Setup />;
}
