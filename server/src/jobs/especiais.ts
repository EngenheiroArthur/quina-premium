// Marca concursos especiais da CAIXA (Quina de São João, Quina Friday e outros) no histórico.
// Eles continuam guardados (a numeração da CAIXA não tem buracos), mas o app não os considera em nada.
// Uso: node src/jobs/especiais.ts <resultados.json> 7051 7173 ...
import { carregar, salvar } from '../results/store.ts';

const [path, ...nums] = process.argv.slice(2);
if (!path || !nums.length) { console.error('uso: node src/jobs/especiais.ts <resultados.json> <concurso> [concurso...]'); process.exit(1); }
const hist = await carregar(path);
const marcados: number[] = [];
for (const s of nums) {
  const n = Number(s);
  const r = hist[n - 1];
  if (!Number.isInteger(n) || !r) throw new Error(`concurso ${s} não está no histórico`);
  if (!r.especial) { r.especial = true; marcados.push(n); }
}
if (marcados.length) await salvar(path, hist);
console.log(JSON.stringify({ marcados, especiais: hist.filter((r) => r.especial).map((r) => r.concurso) }));
