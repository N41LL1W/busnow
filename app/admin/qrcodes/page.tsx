import { headers } from "next/headers";
import { Suspense } from "react";
import QRCode from "qrcode";
import { requireAdmin } from "@/lib/admin-guard";
import { getLinesWithStops } from "@/lib/queries";

async function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    width: 220,
  });
}

async function Gate() {
  await requireAdmin();

  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const proto = requestHeaders.get("x-forwarded-proto") ?? "https";
  const base = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || `${proto}://${host}`;

  const lines = await getLinesWithStops();
  // Uma placa por parada (uma parada pode estar em mais de uma linha)
  const unique = new Map<number, { name: string; codes: string[] }>();
  for (const line of lines) {
    for (const stop of line.stops) {
      const entry = unique.get(stop.id) ?? { name: stop.name, codes: [] };
      entry.codes.push(line.code);
      unique.set(stop.id, entry);
    }
  }

  const items = await Promise.all(
    [...unique.entries()].map(async ([id, info]) => ({
      id,
      ...info,
      url: `${base}/ponto/${id}`,
      svg: await qrSvg(`${base}/ponto/${id}`),
    }))
  );

  return (
    <>
      <p className="mt-1 text-sm text-slate-400 print:hidden">
        Um QR Code por parada: o passageiro aponta a câmera e vê a previsão
        daquele ponto. Para imprimir as placas, use Ctrl+P. Endereço usado:{" "}
        {base} (para fixar outro, defina NEXT_PUBLIC_SITE_URL).
      </p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="break-inside-avoid rounded-lg bg-white p-4 text-center text-slate-900"
          >
            <p className="text-lg font-bold">{item.name}</p>
            <p className="text-xs">Linhas: {item.codes.join(", ")}</p>
            <div
              className="mx-auto mt-2 w-[220px]"
              // SVG gerado por nós mesmos a partir de uma URL nossa: sem conteúdo de terceiros
              dangerouslySetInnerHTML={{ __html: item.svg }}
              role="img"
              aria-label={`QR Code do ponto ${item.name}`}
            />
            <p className="mt-1 text-sm font-medium">Veja o ônibus em tempo real</p>
            <p className="break-all text-[10px] text-slate-500">{item.url}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function QrCodesPage() {
  return (
    <main className="min-h-screen bg-slate-900 p-4 pb-12 text-white sm:p-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-2xl font-bold print:hidden">QR Codes das paradas</h1>
        <Suspense
          fallback={<div className="mt-6 h-72 animate-pulse rounded-lg bg-slate-800" />}
        >
          <Gate />
        </Suspense>
      </div>
    </main>
  );
}
