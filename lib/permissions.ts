// Perfis e permissões do painel. É a única tabela que decide quem pode o quê:
// telas, ações e APIs perguntam aqui.
export const ROLES = {
  admin: "Administrador",
  editor: "Editor",
  auditor: "Auditor",
} as const;

export type Role = keyof typeof ROLES;

export type Permission =
  | "content.write" // linhas, paradas, horários, feriados, avisos, importação
  | "settings.write" // aparência e identidade do serviço
  | "audit.view" // atividades do painel (nomes e e-mails de quem trabalha)
  | "data.export" // baixar arquivos CSV
  | "users.view"; // lista de usuários e perfis

const MATRIX: Record<Role, readonly Permission[]> = {
  admin: ["content.write", "settings.write", "audit.view", "data.export", "users.view"],
  editor: ["content.write", "data.export"],
  auditor: ["audit.view", "data.export"],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export function isRole(value: string): value is Role {
  return value in ROLES;
}

// Para onde cada perfil vai depois de entrar
export function landingPath(role: Role): string {
  return can(role, "content.write") ? "/admin/linhas" : "/admin/auditoria";
}
