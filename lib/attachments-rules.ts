// Regras de arquivos anexados (sem acesso a banco: testável à parte)

export type OwnerType = "operator" | "incident" | "stop";

export const OWNER_TYPES: OwnerType[] = ["operator", "incident", "stop"];
export const MAX_BYTES = 4 * 1024 * 1024; // limite de corpo das funções da Vercel é 4,5 MB
export const MAX_PER_OWNER = 10;

export type FileMime = "application/pdf" | "image/jpeg" | "image/png" | "image/webp";

// O que cada tipo de dono aceita
export const ALLOWED: Record<OwnerType, FileMime[]> = {
  operator: ["application/pdf"],
  incident: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  stop: ["image/jpeg", "image/png", "image/webp"],
};

export const EXTENSION: Record<FileMime, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function isOwnerType(value: string): value is OwnerType {
  return (OWNER_TYPES as string[]).includes(value);
}

// Descobre o tipo REAL pelo começo do arquivo (não confia no nome nem no
// tipo informado pelo navegador)
export function detectMime(bytes: Uint8Array): FileMime | null {
  const startsWith = (sig: number[], offset = 0) =>
    sig.every((value, i) => bytes[offset + i] === value);
  if (bytes.length < 12) return null;
  if (startsWith([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf"; // %PDF-
  if (startsWith([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
    return "image/webp"; // RIFF....WEBP
  }
  return null;
}

// Nome para mostrar: só letras, números e alguns símbolos, no máximo 80 caracteres
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "arquivo";
  const cleaned = base.replace(/[^\p{L}\p{N}._ -]/gu, "_").trim().slice(0, 80);
  return cleaned === "" ? "arquivo" : cleaned;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
