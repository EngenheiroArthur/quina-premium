// Teste da extensão com um volante simulado da Quina. Uso: node extensao/teste/teste-extensao.cjs
// Confere: a ponte recebe os jogos do app (e recusa os inválidos), a página inicial leva direto à Quina,
// jogos de 5, 6 e 15 números entram no carrinho, as Teimosinhas não mudam e a extensão para no aviso de limite.
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const EXT = path.resolve(__dirname, '..');
const MOCK = fs.readFileSync(path.join(__dirname, 'volante-simulado.html'), 'utf8');
const JOGOS = [[80, 5, 33, 12, 61], [1, 2, 3, 4, 5, 6], [10, 20, 30, 40, 50, 60, 70, 80, 9, 19, 29, 39, 49, 59, 69], [1, 1, 2, 3, 4], [1, 2, 3, 81, 5], [1, 2, 3, 4]];
const SITE = 'https://www.loteriasonline.caixa.gov.br/silce-web/';

async function rodar(limite) {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'ntq-')), {
    headless: true, channel: 'chromium', timeout: 30000,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  await ctx.route(SITE + '**', (r) => r.fulfill({ contentType: 'text/html', body: MOCK }));
  await ctx.route('http://localhost:4999/**', (r) => r.fulfill({ contentType: 'text/html', body: '<html><body>app</body></html>' }));
  const app = await ctx.newPage();
  await app.goto('http://localhost:4999/');
  const marca = await app.evaluate(() => document.documentElement.getAttribute('data-nt-quina-extensao'));
  if (!marca) throw new Error('ponte não marcou a página do app');
  const resp = await app.evaluate((j) => new Promise((ok) => {
    addEventListener('message', (e) => { if (e.data.origem === 'nt-quina-extensao' && e.data.tipo === 'recebido') ok(e.data); });
    setTimeout(() => ok(null), 3000);
    postMessage({ origem: 'nt-quina-app', tipo: 'enviar', jogos: j }, location.origin);
  }), JOGOS);
  if (!resp || resp.qtd !== 3 || resp.recusados !== 3) throw new Error('ponte: ' + JSON.stringify(resp));
  // mensagem da Lotofácil não pode ser aceita pela extensão da Quina
  const lf = await app.evaluate(() => new Promise((ok) => {
    addEventListener('message', (e) => { if (e.data.origem === 'nt-quina-extensao') ok(e.data); });
    setTimeout(() => ok(null), 800);
    postMessage({ origem: 'nova-tanabi-app', tipo: 'ping' }, location.origin);
  }));
  if (lf) throw new Error('respondeu a mensagem da Lotofácil');

  // como se voltasse do login: abre a página inicial e a extensão leva à Quina
  const p = await ctx.newPage();
  await p.goto(`${SITE}?lim=${limite}#/home`);
  await p.waitForFunction(() => location.hash === '#/quina', null, { timeout: 5000 }).catch(() => { throw new Error('não foi da página inicial para a Quina'); });
  await p.waitForTimeout(800);
  const box = await p.locator('#nt-quina-painel').boundingBox();
  if (!box) throw new Error('painel não apareceu');
  await p.mouse.click(box.x + 60, box.y + box.height - 62); // botão "Colocar no carrinho"
  await p.waitForTimeout(8000);
  const carrinho = JSON.parse((await p.textContent('#carrinho')) || '[]');
  const teim = await p.textContent('#teim');
  if (teim !== '1') throw new Error('mexeu nas Teimosinhas');
  // clicar em Início depois não deve levar de volta à Quina (só vale logo que a página abre)
  await p.waitForTimeout(5000);
  await p.evaluate(() => { location.hash = '#/home'; });
  await p.waitForTimeout(1500);
  const ficou = await p.evaluate(() => location.hash);
  await ctx.close();
  return { carrinho, ficou };
}

(async () => {
  const todos = await rodar(99);
  const esperado = JOGOS.slice(0, 3).map((j) => [...j].sort((a, b) => a - b));
  if (JSON.stringify(todos.carrinho) !== JSON.stringify(esperado)) throw new Error('carrinho: ' + JSON.stringify(todos.carrinho));
  const limitado = await rodar(2);
  if (limitado.carrinho.length !== 2) throw new Error('limite: ' + JSON.stringify(limitado.carrinho));
  if (limitado.ficou !== '#/home') throw new Error('levou de novo à Quina depois de clicar em Início: ' + limitado.ficou);
  console.log('ok: página inicial levou à Quina; jogos de 5, 6 e 15 números no carrinho; Teimosinhas intactas; parou no aviso de limite');
})().catch((e) => { console.error('FALHOU', e.message); process.exit(1); });
