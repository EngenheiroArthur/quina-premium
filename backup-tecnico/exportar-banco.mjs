// Exporta o "banco" da Quina (C:\QuinaPremium\dados) num JSON unico. So le; nao altera nada.
// Uso: node exportar-banco.mjs <pasta dados> <arquivo de saida>
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const [dir, saida] = process.argv.slice(2);
const arquivos = {};
const matrizes = [];
for (const nome of readdirSync(dir)) {
  const p = join(dir, nome);
  const st = statSync(p);
  if (st.isDirectory()) { for (const m of readdirSync(p)) matrizes.push(`${nome}/${m}`); continue; }
  const txt = readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
  if (nome.endsWith('.json')) { try { arquivos[nome] = JSON.parse(txt); continue; } catch { /* vai como texto */ } }
  arquivos[nome] = txt;
}
const out = { app: 'Quina Premium', exportadoEm: new Date().toISOString(), origem: dir, arquivos, cacheNaoExportado: matrizes };
writeFileSync(saida, JSON.stringify(out, null, 1));
console.log(`exportados ${Object.keys(arquivos).length} arquivos; ${matrizes.length} matrizes listadas`);
