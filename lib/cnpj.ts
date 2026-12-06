// Confere o CNPJ (14 dígitos + dígitos verificadores). Aceita pontuação.
export function normalizeCnpj(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (digits.length !== 14 || /^(\d)\1+$/.test(digits)) return null;

  const check = (length: number) => {
    const weights =
      length === 12
        ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
        : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = weights.reduce((acc, w, i) => acc + w * Number(digits[i]), 0);
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };

  if (check(12) !== Number(digits[12]) || check(13) !== Number(digits[13])) {
    return null;
  }
  return digits;
}

// "12345678000195" -> "12.345.678/0001-95"
export function formatCnpj(digits: string): string {
  return digits.replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    "$1.$2.$3/$4-$5"
  );
}
