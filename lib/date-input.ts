// "2026-11-20" existe de verdade? (barra "2026-02-30")
export function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// "2026-11-20" -> "20/11/2026"
export function brDate(value: string): string {
  return value.split("-").reverse().join("/");
}

// Campo opcional de data: "" = vazio (null); data inválida = undefined
export function optionalDate(value: string): string | null | undefined {
  if (value === "") return null;
  return isRealDate(value) ? value : undefined;
}
