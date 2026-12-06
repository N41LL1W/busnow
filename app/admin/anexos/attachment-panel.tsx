"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { AttachmentItem } from "@/lib/attachments";
import { deleteAttachmentAction } from "./actions";

export function AttachmentPanel({
  ownerType,
  ownerId,
  items,
  accept,
  hint,
  canEdit = true,
}: {
  ownerType: "operator" | "incident" | "stop";
  ownerId: number;
  items: AttachmentItem[];
  accept: string; // ex.: "application/pdf"
  hint: string;
  canEdit?: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.set("ownerType", ownerType);
      body.set("ownerId", String(ownerId));
      body.set("file", file);
      const response = await fetch("/api/admin/attachments", { method: "POST", body });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? `Não foi possível enviar o arquivo (resposta ${response.status}).`);
        return;
      }
      router.refresh();
    } catch {
      setError("Falha de conexão no envio.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      {items.length > 0 && (
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-2 text-sm">
              {item.isImage && ownerType === "stop" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/admin/attachments/${item.id}`}
                  alt={`Foto enviada em ${item.when}`}
                  className="h-14 w-20 rounded object-cover"
                />
              )}
              <a
                href={`/api/admin/attachments/${item.id}`}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 flex-1 truncate text-blue-300 underline"
              >
                {item.name}
              </a>
              <span className="shrink-0 text-xs text-slate-400">
                {item.size} · {item.when}
              </span>
              {canEdit && (
                <form action={deleteAttachmentAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <button
                    type="submit"
                    aria-label={`Excluir arquivo ${item.name}`}
                    className="rounded bg-red-700 px-2 py-1 text-xs font-semibold text-white"
                  >
                    Excluir
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <>
          <label className="block text-xs text-slate-300">
            {ownerType === "stop" && items.length > 0 ? "Trocar arquivo" : "Enviar arquivo"}
            <input
              ref={inputRef}
              type="file"
              accept={accept}
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
              }}
              className="mt-1 block w-full text-xs text-slate-300 file:mr-3 file:rounded file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-white"
            />
          </label>
          <p className="text-xs text-slate-500">{hint}</p>
          {busy && <p role="status" className="text-xs text-slate-300">Enviando...</p>}
          {error && (
            <p role="alert" className="text-xs text-red-400">
              {error}
            </p>
          )}
        </>
      )}
    </div>
  );
}
