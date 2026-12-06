import { normalizeCnpj } from "../lib/cnpj";
import { parseMoneyToCents, rangesOverlap } from "../lib/fares-rules";

let failed = 0;
function eq(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "OK  " : "ERRO"} ${name}${ok ? "" : ` (obtido ${JSON.stringify(got)}, esperado ${JSON.stringify(want)})`}`);
}

eq("4,50", parseMoneyToCents("4,50"), 450);
eq("4.5", parseMoneyToCents("4.5"), 450);
eq("0 gratuito", parseMoneyToCents("0"), 0);
eq("texto", parseMoneyToCents("abc"), null);
eq("negativo", parseMoneyToCents("-1"), null);
eq("acima do máximo", parseMoneyToCents("1001"), null);

eq("períodos sobrepostos", rangesOverlap("2026-01-01", "2026-06-30", "2026-06-01", null), true);
eq("períodos separados", rangesOverlap("2026-01-01", "2026-05-31", "2026-06-01", null), false);
eq("sem fim x sem fim", rangesOverlap("2026-01-01", null, "2027-01-01", null), true);

eq("CNPJ válido", normalizeCnpj("11.222.333/0001-81"), "11222333000181");
eq("CNPJ dígito errado", normalizeCnpj("11.222.333/0001-82"), null);
eq("CNPJ curto", normalizeCnpj("123"), null);

if (failed > 0) {
  console.log(`\n${failed} verificação(ões) falharam.`);
  process.exit(1);
}
console.log("\nTudo certo.");
