import assert from "node:assert/strict";
import { can, landingPath, ROLES, type Permission, type Role } from "../lib/permissions";

const roles = Object.keys(ROLES) as Role[];
const all: Permission[] = ["content.write", "settings.write", "audit.view", "data.export", "users.view"];

// Administrador pode tudo
for (const p of all) assert.ok(can("admin", p), `admin deve ter ${p}`);

// Editor: edita conteúdo, mas não vê atividades, aparência nem usuários
assert.ok(can("editor", "content.write"));
assert.ok(can("editor", "data.export"));
for (const p of ["settings.write", "audit.view", "users.view"] as const) {
  assert.ok(!can("editor", p), `editor não deve ter ${p}`);
}

// Auditor: só leitura (nenhuma escrita)
assert.ok(can("auditor", "audit.view"));
assert.ok(can("auditor", "data.export"));
for (const p of ["content.write", "settings.write", "users.view"] as const) {
  assert.ok(!can("auditor", p), `auditor não deve ter ${p}`);
}

// Cada perfil tem uma tela inicial a que tem acesso
assert.equal(landingPath("admin"), "/admin/linhas");
assert.equal(landingPath("editor"), "/admin/linhas");
assert.equal(landingPath("auditor"), "/admin/auditoria");
assert.equal(roles.length, 3);

console.log("Permissões: tudo certo");
