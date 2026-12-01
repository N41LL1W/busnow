import assert from "node:assert/strict";
import { parseCsv, toCsv } from "../lib/csv";
import { parseScheduleCsv } from "../lib/schedule-import";

// 1) Ida e volta com ponto e vírgula, aspas e acentos
const csv = toCsv(["a", "b"], [["x;y", 'diz "oi"'], ["=1+1", null]]);
const back = parseCsv(csv);
assert.deepEqual(back[1], ["x;y", 'diz "oi"']);
assert.equal(back[2][0], "'=1+1"); // proteção contra fórmula

// 2) Importação válida (aceita 6:00, duplicados somem, aliases de dia)
const ok = parseScheduleCsv("linha;tipo_dia;saida\r\nC1;weekday;6:00\r\nC1;weekday;06:00\r\nC1;Sábado;07:30\r\n");
assert.ok("rows" in ok && ok.rows.length === 2);

// 3) Erros: cabeçalho, dia e horário inválidos
assert.ok("errors" in parseScheduleCsv("x;y\r\n1;2"));
const bad = parseScheduleCsv("linha;tipo_dia;saida\nC1;hoje;25:00");
assert.ok("errors" in bad && bad.errors.length === 1);

console.log("CSV: tudo certo");