import { base32Decode, base32Encode, generateRecoveryCode, hotp, normalizeRecoveryCode, verifyTotp } from "../lib/totp";

let failed = 0;
function eq(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "OK  " : "ERRO"} ${name}${ok ? "" : ` (obtido ${JSON.stringify(got)}, esperado ${JSON.stringify(want)})`}`);
}

// Vetores oficiais da RFC 6238 (SHA-1, segredo "12345678901234567890"), 6 últimos dígitos
const key = Buffer.from("12345678901234567890");
const vectors: [number, string][] = [
  [59, "287082"],
  [1111111109, "081804"],
  [1111111111, "050471"],
  [1234567890, "005924"],
  [2000000000, "279037"],
  [20000000000, "353130"],
];
for (const [seconds, expected] of vectors) {
  eq(`RFC 6238 t=${seconds}`, hotp(key, Math.floor(seconds / 30)), expected);
}

const secret = base32Encode(key);
eq("base32 do segredo de teste", secret, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
eq("base32 ida e volta", base32Decode(secret).toString(), "12345678901234567890");

const now = 1111111109 * 1000;
const step = Math.floor(now / 30000);
eq("código certo é aceito", verifyTotp(secret, "081804", now), step);
eq("código errado é recusado", verifyTotp(secret, "000000", now), null);
eq("intervalo anterior é tolerado", verifyTotp(secret, "081804", now + 30000), step);
eq("dois intervalos depois é recusado", verifyTotp(secret, "081804", now + 90000), null);
eq("mesmo código não vale duas vezes", verifyTotp(secret, "081804", now, step), null);
eq("texto não numérico é recusado", verifyTotp(secret, "abcdef", now), null);

const code = generateRecoveryCode();
eq("código de recuperação tem formato XXXXX-XXXXX", /^[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(code), true);
eq("normalização ignora hífen e minúsculas", normalizeRecoveryCode("ab3de-fgh2k"), "AB3DEFGH2K");

// Cifra do segredo
process.env.TOTP_ENCRYPTION_KEY = "chave-de-teste-com-mais-de-32-caracteres-ok";
import("../lib/two-factor").then(({ decryptSecret, encryptSecret }) => {
  const stored = encryptSecret(secret);
  eq("segredo cifrado não é o texto original", stored.includes(secret), false);
  eq("cifra ida e volta", decryptSecret(stored), secret);
  let tampered = false;
  try {
    decryptSecret(stored.slice(0, -2) + "AA");
  } catch {
    tampered = true;
  }
  eq("segredo adulterado é recusado", tampered, true);

  if (failed > 0) {
    console.log(`\n${failed} verificação(ões) falharam.`);
    process.exit(1);
  }
  console.log("\nTudo certo.");
});
