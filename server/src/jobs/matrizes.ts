// Pré-calcula as matrizes de fechamento (quadra e terno, sem fixas e com até 2 fixas) para 20 a 50 dezenas.
// Uso: node src/jobs/matrizes.ts data/matrizes [vMin] [vMax]
import { obterMatriz } from '../engine/matrizes.ts';
const [pasta = 'data/matrizes', a = '20', b = '50'] = process.argv.slice(2);
for (let v = +a; v <= +b; v++) for (const t of [4, 3]) for (let f = 0; f <= 2; f++) {
  const t0 = Date.now(), m = obterMatriz(v, 5 - f, t - f, pasta);
  console.log(`v=${v} garantia=${t} fixas=${f}: ${m.length} jogos (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}
