export const FARE_LABELS = {
  full: "Inteira",
  student: "Estudante",
  senior: "Idoso",
} as const;

export type FareKind = keyof typeof FARE_LABELS;

export function isFareKind(value: string): value is FareKind {
  return value in FARE_LABELS;
}

// "4,50", "4.50", "R$ 4,5" ou "4" -> centavos (450). Inválido -> null.
// Aceita 0 (gratuidade). Máximo R$ 1.000,00.
export function parseMoneyToCents(input: string): number | null {
  const text = input.replace(/R\$/gi, "").replace(/\s/g, "");
  if (!/^\d+([.,]\d{1,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text.replace(",", ".")) * 100);
  return cents >= 0 && cents <= 100000 ? cents : null;
}

const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatMoney(cents: number): string {
  return cents === 0 ? "Gratuito" : money.format(cents / 100);
}

// Dois períodos (datas ISO; fim vazio = sem fim) se sobrepõem?
export function rangesOverlap(
  aStart: string,
  aEnd: string | null,
  bStart: string,
  bEnd: string | null
): boolean {
  const aLast = aEnd ?? "9999-12-31";
  const bLast = bEnd ?? "9999-12-31";
  return aStart <= bLast && bStart <= aLast;
}
