import { cleanFileName, detectMime, formatSize, ALLOWED } from "../lib/attachments-rules";

let failed = 0;
function eq(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "OK  " : "ERRO"} ${name}${ok ? "" : ` (obtido ${JSON.stringify(got)}, esperado ${JSON.stringify(want)})`}`);
}
const pad = (bytes: number[]) => new Uint8Array([...bytes, ...new Array(16).fill(0)]);

eq("PDF", detectMime(pad([0x25, 0x50, 0x44, 0x46, 0x2d])), "application/pdf");
eq("JPEG", detectMime(pad([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
eq("PNG", detectMime(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
eq("WEBP", detectMime(pad([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), "image/webp");
eq("executável (MZ) recusado", detectMime(pad([0x4d, 0x5a, 0x90])), null);
eq("HTML recusado", detectMime(new TextEncoder().encode("<html><script>alert(1)</script>")), null);
eq("arquivo pequeno demais", detectMime(new Uint8Array([0x25, 0x50])), null);

eq("operadora só PDF", ALLOWED.operator, ["application/pdf"]);
eq("ponto só imagem", ALLOWED.stop.includes("application/pdf"), false);

eq("nome com caminho", cleanFileName("C:\\docs\\contrato 2026.pdf"), "contrato 2026.pdf");
eq("nome com símbolos", cleanFileName("a<b>:c?.pdf"), "a_b__c_.pdf");
eq("nome vazio", cleanFileName("///"), "arquivo");
eq("tamanho KB", formatSize(2048), "2 KB");
eq("tamanho MB", formatSize(3 * 1024 * 1024), "3,0 MB");

if (failed > 0) {
  console.log(`\n${failed} verificação(ões) falharam.`);
  process.exit(1);
}
console.log("\nTudo certo.");
