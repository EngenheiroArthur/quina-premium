// API do app. Sem dependências: node:http.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { Worker } from 'node:worker_threads';
import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { Cnk } from '../engine/bits.ts';
import { matrizPronta, obterMatriz, LIMITE_NA_HORA } from '../engine/matrizes.ts';
import { GARANTIA } from '../engine/fechamento.ts';
import { painel, conferir, juntas, consultar, geral } from '../studies/painel.ts';
import { analisar } from '../studies/analise.ts';
import { deLinha, type LinhaPremio } from '../results/premio.ts';
import { verificarToken, assinarToken, type Usuario } from '../auth/token.ts';
import { Assinaturas } from '../auth/assinaturas.ts';
import { preparar, gerar, ErroPedido, DESCRICAO, type PedidoJogos, type RespostaJogos, type Plano } from './jogos.ts';
import { ContadorUso, ABAS } from './uso.ts';
import { perguntar, EXEMPLOS } from '../studies/pergunta.ts';
import { venceu, type Contexto } from './contexto.ts';
import { situacao } from '../results/situacao.ts';
import { ipDe, Limitador, LIMITES_PADRAO, type Limites } from './limites.ts';

export interface Config {
  /** segredo HS256 dos tokens de login (JWT secret do Supabase) */
  segredoToken: string;
  /** valor esperado no cabeçalho Authorization do webhook do RevenueCat */
  segredoWebhook: string;
  /** gerar jogos numa thread separada (desligado nos testes) */
  usarWorker?: boolean;
  /** pasta com o app compilado (app/dist) para servir no mesmo endereço */
  pastaApp?: string;
  /** onde guardar as matrizes reduzidas já calculadas */
  pastaMatrizes?: string;
  /** arquivo do contador de uso anônimo (sem ele, conta só em memória) */
  arquivoUso?: string;
  /** limites contra abuso (padrão: LIMITES_PADRAO) */
  limites?: Partial<Limites>;
}


class ErroHttp extends Error { status: number; espera?: number; constructor(status: number, msg: string, espera?: number) { super(msg); this.status = status; this.espera = espera; } }

const LIMITE_CORPO = 64 * 1024;

async function lerJson(req: IncomingMessage): Promise<any> {
  let tam = 0; const partes: Buffer[] = [];
  for await (const p of req) { tam += p.length; if (tam > LIMITE_CORPO) throw new ErroHttp(413, 'corpo grande demais'); partes.push(p); }
  try { return JSON.parse(Buffer.concat(partes).toString('utf8') || '{}'); } catch { throw new ErroHttp(400, 'JSON inválido'); }
}

/** Cabeçalhos de proteção do navegador: não deixa outro site abrir o app escondido dentro dele, etc. */
const PROTECAO = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'cross-origin-opener-policy': 'same-origin',
};

function responder(res: ServerResponse, status: number, corpo: unknown, extra: Record<string, string> = {}) {
  res.writeHead(status, { ...PROTECAO, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*', ...extra });
  res.end(JSON.stringify(corpo));
}

const igualSeguro = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/** Prêmio de um concurso (com a estimativa do próximo quando é o último). */
/** rateio compacto para o app: [g5, v5, g4, v4, g3, v3, g2, v2] */
const rateioDe = (l: LinhaPremio | undefined) => (l ? [...l.slice(0, 6), l[10] ?? 0, l[11] ?? 0] : undefined);
const premioDe = (c: Contexto, n: number) => { const r = c.resultados[n - 1]; return deLinha(n, r.data, c.premios.porConcurso[n], n === c.resultados.length ? c.premios.proximo : null); };

/** Rotas que fazem muita conta: limite menor por minuto. A consulta de uma combinação ficou de fora: é leve,
 *  a Estatística pede uma a cada toque no volante e o Painel pede uma por combinação acompanhada. */
const PESADAS = new Set(['POST /v1/jogos', 'POST /v1/analise', 'POST /v1/pergunta', 'POST /v1/conferir', 'GET /v1/estudos']);

export function criarApi(ctx: () => Contexto, assinaturas: Assinaturas, cfg: Config) {
  const lim = { ...LIMITES_PADRAO, ...cfg.limites };
  const porIp = new Limitador(lim.porMinuto, 60_000);
  const pesadas = new Limitador(lim.pesadosPorMinuto, 60_000);
  const errosIp = new Limitador(lim.errosLogin, 15 * 60_000);
  const errosGeral = new Limitador(lim.errosLoginGeral, 15 * 60_000);
  setInterval(() => { porIp.faxina(); pesadas.faxina(); errosIp.faxina(); errosGeral.faxina(); }, 5 * 60_000).unref();
  let geracoes = 0;
  const uso = new ContadorUso(cfg.arquivoUso);
  const ehAdmin = (u: Usuario | null) => !!u && u.id.startsWith('convite:') && !!ctx().convites.get(u.id.slice(8))?.admin;
  const muitos = (espera: number) => new ErroHttp(429, 'Muitos pedidos seguidos. Espere um pouco e tente de novo.', espera);

  const usuario = (req: IncomingMessage, obrigatorio: boolean): Usuario | null => {
    const h = req.headers.authorization ?? '';
    if (!h.startsWith('Bearer ')) { if (obrigatorio) throw new ErroHttp(401, 'faça login'); return null; }
    try { return verificarToken(h.slice(7), cfg.segredoToken); } catch { throw new ErroHttp(401, 'login inválido ou expirado'); }
  };
  const plano = (u: Usuario | null): Plano => {
    if (!u) return { premium: false };
    const conv = u.id.startsWith('convite:') ? ctx().convites.get(u.id.slice(8)) : undefined;
    if (u.id.startsWith('convite:') && !conv) throw new ErroHttp(401, 'convite cancelado');
    return { premium: conv ? conv.premium && !venceu(conv) : assinaturas.ehPremium(u.id) };
  };

  const gerarAsync = (args: [Parameters<typeof gerar>[0], Parameters<typeof gerar>[1], Parameters<typeof gerar>[2], Plano]): Promise<RespostaJogos> => {
    if (!cfg.usarWorker) return Promise.resolve(gerar(args[0], args[1], args[2], args[3], (v, k, t) => obterMatriz(v, k, t, cfg.pastaMatrizes)));
    const [pr, filtros, hist, pl] = args;
    // poucas gerações ao mesmo tempo: o computador do servidor não pode travar se muita gente pedir junto
    if (geracoes >= lim.geracoesSimultaneas) return Promise.reject(new ErroHttp(503, 'O servidor está gerando outros jogos agora. Tente de novo em alguns segundos.', 10));
    geracoes++;
    return new Promise<RespostaJogos>((ok, falha) => {
      const w = new Worker(new URL('./worker.ts', import.meta.url), { workerData: { pr, filtros, hist, plano: pl, pastaMatrizes: cfg.pastaMatrizes } });
      const relogio = setTimeout(() => { w.terminate(); falha(new ErroHttp(503, 'A geração demorou demais. Tente com menos dezenas.')); }, lim.tempoMaxGeracao);
      w.once('message', (m) => { clearTimeout(relogio); ok(m); w.terminate(); });
      w.once('error', (e) => { clearTimeout(relogio); falha(e); });
    }).finally(() => { geracoes--; });
  };

  async function rota(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://local');
    const c = ctx();
    const ultimo = c.resultados[c.resultados.length - 1];
    const chave = `${req.method} ${url.pathname}`;
    if (url.pathname.startsWith('/v1/') && req.method !== 'OPTIONS') {
      const ip = ipDe(req);
      if (!porIp.contar(ip)) throw muitos(60);
      if (PESADAS.has(chave) && !pesadas.contar(ip)) throw muitos(60);
    }
    switch (chave) {
      case 'OPTIONS ' + url.pathname:
        res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST' });
        return res.end();
      case 'GET /v1/saude':
        return responder(res, 200, { ok: true, ultimoConcurso: ultimo.concurso });
      case 'GET /v1/aviso': {
        // aviso calmo para os clientes no Painel: só diz que o resultado oficial está sendo aguardado,
        // sem motivo nem detalhes (esses ficam na faixa da administração). Mesma condição da faixa.
        const s = situacao(ultimo.concurso, c.premios.proximo, c.busca);
        return responder(res, 200, s.estado === 'em-dia' || !s.esperando ? { aguardando: false } : { aguardando: true, concurso: s.esperando.concurso, sorteio: s.esperando.sorteio });
      }
      case 'GET /v1/resultados/ultimo':
        return responder(res, 200, ultimo);
      case 'GET /v1/resultados': {
        const desde = Math.max(1, Number(url.searchParams.get('desde') ?? ultimo.concurso - 99) || 1);
        return responder(res, 200, c.resultados.slice(desde - 1, desde - 1 + 500));
      }
      case 'GET /v1/painel':
        return responder(res, 200, { ...geral(c.hist, ultimo.concurso, ultimo.data), premio: premioDe(c, ultimo.concurso) });
      case 'GET /v1/resultado': {
        const n = Number(url.searchParams.get('concurso') ?? ultimo.concurso) || ultimo.concurso;
        const r = c.resultados[n - 1];
        if (!r) throw new ErroHttp(404, `concurso ${n} não está no histórico`);
        return responder(res, 200, { ...r, primeiro: 1, ultimo: ultimo.concurso, premio: premioDe(c, n) });
      }
      case 'POST /v1/consulta': {
        const { dezenas } = await lerJson(req);
        if (!Array.isArray(dezenas) || dezenas.length < 1 || dezenas.length > 5 || new Set(dezenas).size !== dezenas.length || !dezenas.every((d) => Number.isInteger(d) && d >= 1 && d <= 80))
          throw new ErroHttp(400, 'escolha de 1 a 5 dezenas diferentes, de 1 a 80');
        return responder(res, 200, consultar(c.hist, dezenas));
      }
      case 'POST /v1/pergunta': {
        const { texto } = await lerJson(req);
        if (typeof texto !== 'string' || !texto.trim() || texto.length > 300) throw new ErroHttp(400, 'escreva o que você quer saber (até 300 letras)');
        return responder(res, 200, { ...perguntar(c.hist, texto), exemplos: EXEMPLOS });
      }
      case 'GET /v1/estudos': {
        const jp = url.searchParams.get('janela');
        const janela = jp === 'todos' ? c.hist.length : Math.min(c.hist.length, Math.max(5, Number(jp ?? 50) || 50));
        return responder(res, 200, { ...painel(c.hist, janela), juntas: juntas(c.hist, janela) });
      }
      case 'GET /v1/filtros': {
        const pl = plano(usuario(req, false));
        return responder(res, 200, c.publicos.map((p) => ({ ...p, liberado: pl.premium || c.gratis.has(c.porId.get(p.id) ?? '') })));
      }
      case 'POST /v1/entrar': {
        // contra quem tenta adivinhar códigos: poucas tentativas erradas por aparelho e no total
        const ip = ipDe(req);
        if (errosIp.estourou(ip) || errosGeral.estourou('*')) throw new ErroHttp(429, 'Muitas tentativas de código erradas. Espere 15 minutos e tente de novo.', 900);
        const { codigo } = await lerJson(req);
        const conv = typeof codigo === 'string' && codigo.length <= 40 ? c.convites.get(codigo.trim().toUpperCase()) : undefined;
        if (!conv) {
          errosIp.contar(ip); errosGeral.contar('*');
          console.warn(`${new Date().toISOString()} entrar: código errado`);
          throw new ErroHttp(401, 'código de convite inválido');
        }
        console.log(`${new Date().toISOString()} entrar: ${conv.codigo.trim().toUpperCase()} (${conv.nome})`);
        if (venceu(conv)) throw new ErroHttp(401, 'este código de teste já expirou');
        const token = assinarToken({ sub: `convite:${conv.codigo.trim().toUpperCase()}`, nome: conv.nome, exp: Math.floor(Date.now() / 1000) + 30 * 86400 }, cfg.segredoToken);
        return responder(res, 200, { token, nome: conv.nome, premium: conv.premium, validoAte: conv.validoAte });
      }
      case 'POST /v1/uso': {
        const { visitante, aba } = await lerJson(req);
        if (typeof visitante !== 'string' || !/^[a-z0-9-]{8,64}$/i.test(visitante) || !(ABAS as readonly string[]).includes(aba)) throw new ErroHttp(400, 'pedido inválido');
        let u: Usuario | null = null;
        try { u = usuario(req, false); } catch { /* token velho: conta como visitante */ }
        uso.registrar(visitante, u?.id ?? null, aba);
        return responder(res, 200, { ok: true });
      }
      case 'GET /v1/uso': {
        if (!ehAdmin(usuario(req, true))) throw new ErroHttp(403, 'só para a administração');
        return responder(res, 200, uso.resumo());
      }
      case 'GET /v1/admin/situacao': {
        // aviso da busca de resultados: só a administração vê; clientes recebem 403 e o app não mostra nada
        if (!ehAdmin(usuario(req, true))) throw new ErroHttp(403, 'só para a administração');
        return responder(res, 200, situacao(c.resultados.at(-1)!.concurso, c.premios.proximo, c.busca));
      }
      case 'GET /v1/conta': {
        const u = usuario(req, true)!;
        const conv = u.id.startsWith('convite:') ? c.convites.get(u.id.slice(8)) : undefined;
        return responder(res, 200, { id: u.id, admin: ehAdmin(u), premium: plano(u).premium, validoAte: conv?.premium ? conv.validoAte : undefined, expirou: conv ? venceu(conv) : false });
      }
      case 'POST /v1/jogos': {
        const u = usuario(req, true)!;
        const pl = plano(u);
        const pedido = (await lerJson(req)) as PedidoJogos;
        const pr = preparar(pedido, pl, c.filtros, c.gratis, c.porId);
        const nv = pr.variaveis.length, k = 5 - pr.fixas.length, t = GARANTIA[pr.matriz] - pr.fixas.length;
        if (pr.matriz !== 'quina' && Cnk(nv, k) > LIMITE_NA_HORA && !matrizPronta(nv, k, t, cfg.pastaMatrizes))
          throw new ErroHttp(409, `Esta matriz de ${pr.matriz} ainda está sendo preparada no servidor. Tente com menos dezenas variáveis ou daqui a pouco.`);
        const r = await gerarAsync([pr, c.filtros, c.hist, pl]);
        // troca o nome real pelo codinome e uma descrição curta do que o filtro olha (sem limites nem grupos)
        const pub = new Map([...c.porId.entries()].map(([id, nome]) => [nome, { id, nome: c.codinomes[nome] }]));
        const cortes = r.cortes?.map((x) => ({ ...pub.get(x.nome)!, descricao: DESCRICAO[x.kind] ?? 'Filtro exclusivo', reprovados: x.reprovados, base: x.base }));
        return responder(res, 200, { ...r, cortes });
      }
      case 'POST /v1/analise': {
        const corpo = await lerJson(req);
        const ok = (v: unknown) => Array.isArray(v) && v.every((d) => Number.isInteger(d) && d >= 1 && d <= 80);
        if (!ok(corpo.fixas ?? []) || !ok(corpo.variaveis ?? [])) throw new ErroHttp(400, 'use dezenas de 1 a 80');
        const fixas = [...new Set(corpo.fixas as number[] ?? [])], variaveis = [...new Set(corpo.variaveis as number[] ?? [])].filter((d) => !fixas.includes(d));
        if (fixas.length > 4 || fixas.length + variaveis.length < 5) throw new ErroHttp(400, 'escolha de 5 a 80 dezenas, com no máximo 4 fixas');
        return responder(res, 200, analisar(c.hist, fixas, variaveis));
      }
      case 'GET /v1/historico': {
        // últimos concursos (dado público), para o app simular apostas no próprio aparelho
        const n = Math.min(1000, Math.max(1, Number(url.searchParams.get('ultimos') ?? 50) || 50));
        return responder(res, 200, c.resultados.slice(-n).map((r) => ({ concurso: r.concurso, data: r.data, dezenas: r.dezenas, rateio: rateioDe(c.premios.porConcurso[r.concurso]) })));
      }
      case 'POST /v1/conferir': {
        const pl = plano(usuario(req, false));
        const corpo = await lerJson(req);
        const jogos: number[][] = corpo.jogos;
        const n = Number(corpo.concurso ?? ultimo.concurso);
        if (!Array.isArray(jogos) || !jogos.length) throw new ErroHttp(400, 'envie a lista de jogos');
        if (!pl.premium && jogos.length > 10) throw new ErroHttp(403, 'no plano grátis, confira até 10 jogos por vez');
        if (jogos.length > 5000) throw new ErroHttp(400, 'no máximo 5000 jogos');
        if (jogos.some((j) => !Array.isArray(j) || j.length < 5 || j.length > 15 || j.some((d) => !Number.isInteger(d) || d < 1 || d > 80))) throw new ErroHttp(400, 'cada jogo deve ter de 5 a 15 dezenas de 1 a 80');
        const r = c.resultados[n - 1];
        if (!r) throw new ErroHttp(404, `concurso ${n} ainda não está no histórico`);
        return responder(res, 200, { concurso: n, resultado: r.dezenas, acertos: conferir(jogos, r.dezenas) });
      }
      case 'POST /v1/webhooks/revenuecat': {
        if (!igualSeguro(req.headers.authorization ?? '', cfg.segredoWebhook)) throw new ErroHttp(401, 'não autorizado');
        const corpo = await lerJson(req);
        if (!corpo.event?.app_user_id || !corpo.event?.type) throw new ErroHttp(400, 'evento inválido');
        await assinaturas.aplicarEvento(corpo.event);
        return responder(res, 200, { ok: true });
      }
      default:
        if ((req.method === 'GET' || req.method === 'HEAD') && cfg.pastaApp && !url.pathname.startsWith('/v1/')) return servirApp(url.pathname, res, req.headers.host);
        throw new ErroHttp(404, 'rota não encontrada');
    }
  }

  const TIPOS: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.ico': 'image/x-icon', '.pdf': 'application/pdf' };
  async function servirApp(caminho: string, res: ServerResponse, host = '') {
    const raiz = resolve(cfg.pastaApp!);
    let decodificado: string;
    try { decodificado = decodeURIComponent(caminho); } catch { throw new ErroHttp(404, 'não encontrado'); }
    let alvo = resolve(raiz, '.' + decodificado);
    if (alvo !== raiz && !alvo.startsWith(raiz + sep)) throw new ErroHttp(404, 'não encontrado');
    let dados: Buffer;
    try { dados = await readFile(alvo); } catch { alvo = resolve(raiz, 'index.html'); dados = await readFile(alvo); }
    const ext = extname(alvo);
    // prévia do link (WhatsApp etc.): a imagem precisa do endereço completo, e o link público muda quando o túnel reinicia
    if (ext === '.html' && /^[a-z0-9-]+\.trycloudflare\.com$/.test(host)) dados = Buffer.from(dados.toString('utf8').replace('content="icone-512.png', `content="https://${host}/icone-512.png`));
    res.writeHead(200, { ...PROTECAO, 'content-type': TIPOS[ext] ?? 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
    res.end(dados);
  }

  return createServer((req, res) => {
    rota(req, res).catch((e) => {
      if (e instanceof ErroHttp) return responder(res, e.status, { erro: e.message }, e.espera ? { 'retry-after': String(e.espera) } : {});
      if (e instanceof ErroPedido) return responder(res, 400, { erro: e.message });
      console.error(e);
      responder(res, 500, { erro: 'erro interno' });
    });
  });
}
