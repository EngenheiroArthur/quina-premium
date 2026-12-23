// Quina-Vision - coloca no carrinho do Loterias Online da CAIXA os jogos guardados pela extensão.
// Faz o mesmo que o jogador faria com o mouse: limpa o volante, ajusta a quantidade de números,
// marca as dezenas e clica em "Colocar no Carrinho", um jogo por vez. Nunca mexe em login, senha
// nem pagamento: quem confere e paga o carrinho é o próprio jogador.
//
// Elementos do volante da Quina (template QuinaView.html da CAIXA, conferido em 07/12/2026):
// a#n01…a#n80 em ul.escolhe-numero.quina (marcada = classe "selected"), #limparvolante,
// #aumentarnumero / #diminuirnumero (quantidade de números, 5 a 15), #colocarnocarrinho.
// As Teimosinhas (#aumentarteimosinha) ficam como o jogador deixou.
(function () {
  var ESPERA_CARRINHO = 15000;
  var JANELA_IR_QUINA = 12000; // depois que a página abre (ou volta do login), quanto tempo vale levar à Quina
  var abriuEm = Date.now();
  var estado = 'parado'; // parado | enviando
  var pedirParada = false;
  var mensagem = '';
  var enviadosAgora = 0;

  var dorme = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  async function esperar(cond, ms) {
    var fim = Date.now() + ms;
    while (Date.now() < fim) { if (cond()) return true; await dorme(80); }
    return cond();
  }
  var $ = function (s) { return document.querySelector(s); };
  // #/quina (normal) e #/quina/especial (Quina de São João) usam o mesmo volante.
  var naQuina = function () { return /^#\/quina(\/especial)?\/?(\?.*)?$/.test(location.hash); };
  var naInicial = function () { return /^(#\/?(home)?\/?(\?.*)?)?$/.test(location.hash); };
  var volantePronto = function () { return !!($('#colocarnocarrinho') && $('ul.escolhe-numero.quina') && $('#n01') && $('#n80')); };
  var marcadas = function () {
    return Array.prototype.map.call(document.querySelectorAll('ul.escolhe-numero a.selected'), function (a) { return Number(a.id.slice(1)); });
  };
  var avisoAberto = function () {
    var m = document.querySelector('.modal.in, .modal.show');
    return !!(m && m.offsetParent !== null) || !!(m && getComputedStyle(m).display === 'block');
  };
  // O primeiro .numero-item do volante é "Quantidade de números da aposta" (o segundo é Teimosinhas).
  function qtdNoVolante() {
    var s = document.querySelector('#container-volante .numero-item .input-mais-menos span');
    return s ? Number(s.textContent.trim()) : NaN;
  }

  async function ajustarQtd(alvo) {
    for (var i = 0; i < 15 && qtdNoVolante() !== alvo; i++) {
      var botao = qtdNoVolante() < alvo ? $('#aumentarnumero') : $('#diminuirnumero');
      if (!botao) break;
      botao.click();
      await dorme(60);
    }
    return qtdNoVolante() === alvo;
  }

  async function colocarJogo(jogo) {
    if (avisoAberto()) throw new Error('A CAIXA está mostrando um aviso na tela. Leia, feche o aviso e clique em Continuar.');
    $('#limparvolante').click();
    if (!(await esperar(function () { return marcadas().length === 0; }, 3000))) throw new Error('Não consegui limpar o volante.');
    await dorme(150);
    if (!(await ajustarQtd(jogo.length))) throw new Error('Não consegui ajustar a quantidade de números para ' + jogo.length + '.');
    for (var i = 0; i < jogo.length; i++) {
      var a = document.getElementById('n' + NTQuina.p2(jogo[i]));
      if (!a) throw new Error('Não achei a dezena ' + NTQuina.p2(jogo[i]) + ' no volante. A CAIXA pode ter mudado a página.');
      if (!a.classList.contains('selected')) a.click();
      await dorme(35);
    }
    var conferido = await esperar(function () {
      var m = marcadas();
      return m.length === jogo.length && jogo.every(function (n) { return m.indexOf(n) >= 0; });
    }, 3000);
    if (!conferido) throw new Error('As dezenas marcadas não conferem com o jogo ' + jogo.map(NTQuina.p2).join(' ') + '.');
    $('#colocarnocarrinho').click();
    // Deu certo quando o site limpa o volante sozinho depois de incluir a aposta.
    var r = await esperar(function () { return marcadas().length === 0 || avisoAberto(); }, ESPERA_CARRINHO);
    if (avisoAberto()) throw new Error('A CAIXA mostrou um aviso. Leia com atenção (pode ser login, limite do carrinho ou horário). Depois de resolver, clique em Continuar.');
    if (!r) throw new Error('O site da CAIXA não confirmou a inclusão. Confira o carrinho antes de continuar.');
  }

  async function enviar() {
    if (estado === 'enviando') return;
    if (!volantePronto()) { mensagem = 'Abra o volante da Quina (e confirme a idade, se o site pedir).'; desenhar(); return; }
    estado = 'enviando'; pedirParada = false; mensagem = '';
    desenhar();
    try {
      while (!pedirParada) {
        var fila = await NTQuina.lerFila();
        if (!fila || !fila.jogos.length) break;
        await colocarJogo(fila.jogos[0]);
        fila.jogos.shift();
        enviadosAgora++;
        await NTQuina.gravarFila(fila);
        desenhar();
        await dorme(400);
      }
      var resto = await NTQuina.lerFila();
      mensagem = resto ? 'Parado. Clique em Continuar quando quiser.' : 'Pronto! ' + enviadosAgora + ' jogo(s) no carrinho. Agora confira o carrinho e faça o pagamento no site da CAIXA.';
    } catch (e) {
      mensagem = e.message;
    }
    estado = 'parado';
    desenhar();
  }

  // ---------- depois do login, ir direto para a Quina ----------
  // Só quando a página acabou de abrir (por exemplo, voltando do login da CAIXA), caiu na página
  // inicial, há jogos esperando e eles foram enviados pelo app há menos de 1 hora. Se o jogador
  // clicar em "Início" depois, a extensão não o tira de lá.
  async function irParaQuinaSePreciso() {
    if (Date.now() - abriuEm > JANELA_IR_QUINA || !naInicial()) return;
    var fila = await NTQuina.lerFila();
    if (!fila || !fila.jogos.length || (await NTQuina.irAte()) < Date.now()) return;
    if (Date.now() - abriuEm > JANELA_IR_QUINA || !naInicial()) return;
    location.hash = '#/quina';
  }

  // ---------- painel na tela ----------
  var host, raiz;
  function criarPainel() {
    host = document.createElement('div');
    host.id = 'nt-quina-painel';
    // canto inferior esquerdo, para não cobrir o quadro da extensão da Lotofácil (canto direito)
    host.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483647;max-width:340px;';
    raiz = host.attachShadow({ mode: 'closed' });
    raiz.addEventListener('click', aoClicar);
    document.documentElement.appendChild(host);
  }
  var CSS = '*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}' +
    '.p{background:#0a1226;color:#eef3fc;border:2px solid #f5c542;border-radius:16px;padding:14px 16px;box-shadow:0 8px 30px rgba(0,0,0,.35);font-size:14px;line-height:1.45}' +
    '.t{display:flex;align-items:center;gap:8px;font-weight:800;font-size:15px;margin-bottom:6px}.t img{width:26px;height:26px;border-radius:6px}' +
    '.x{margin-left:auto;background:none;border:0;color:#a8b6cd;font-size:20px;cursor:pointer}' +
    '.j{font-family:ui-monospace,Consolas,monospace;font-size:12px;color:#a8b6cd;margin:6px 0}' +
    '.m{margin:8px 0;padding:8px 10px;border-radius:10px;background:#0f1933}' +
    '.b{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}' +
    'button.k{border:0;border-radius:10px;padding:9px 14px;font-weight:700;cursor:pointer;background:linear-gradient(#ffe27a,#f5c542);color:#0a152a}' +
    'button.k.alt{background:#0f1933;color:#eef3fc;border:1px solid #1f2e4d}button.k:disabled{opacity:.5;cursor:default}' +
    '.a{font-size:11.5px;color:#a8b6cd;margin-top:8px}';

  var fechado = false;
  async function desenhar() {
    var fila = await NTQuina.lerFila();
    if (!fila && !mensagem) { if (host) host.remove(), host = null; return; }
    if (fechado && estado !== 'enviando') return;
    if (!host) criarPainel();
    var qtd = fila ? fila.jogos.length : 0;
    var html = '<style>' + CSS + '</style><div class="p" role="dialog" aria-label="Quina-Vision - Enviar ao carrinho">' +
      '<div class="t"><img alt="" src="' + chrome.runtime.getURL('icone-48.png') + '">Quina-Vision - Enviar ao carrinho<button class="x" data-a="fechar" title="Esconder">×</button></div>';
    if (qtd) {
      html += '<div><b>' + qtd + '</b> jogo(s) esperando para ir ao carrinho' + (enviadosAgora ? ' (' + enviadosAgora + ' já foram)' : '') + '.</div>';
      html += '<div class="j">' + fila.jogos.slice(0, 3).map(function (j) { return j.map(NTQuina.p2).join(' '); }).join('<br>') + (qtd > 3 ? '<br>…' : '') + '</div>';
    }
    if (estado === 'enviando') html += '<div class="m">Colocando no carrinho… não mexa no volante enquanto isso.</div>';
    if (mensagem) html += '<div class="m">' + mensagem.replace(/</g, '&lt;') + '</div>';
    html += '<div class="b">';
    if (qtd && !naQuina()) html += '<button class="k" data-a="abrir">Abrir a Quina</button>';
    else if (qtd && estado !== 'enviando') html += '<button class="k" data-a="enviar">' + (enviadosAgora ? 'Continuar' : 'Colocar no carrinho') + '</button>';
    if (estado === 'enviando') html += '<button class="k alt" data-a="parar">Parar</button>';
    if (qtd && estado !== 'enviando') html += '<button class="k alt" data-a="descartar">Descartar jogos</button>';
    if (!qtd && mensagem) html += '<button class="k alt" data-a="ok">Ok</button>';
    html += '</div><div class="a">Entre na sua conta da CAIXA antes. A extensão só marca os jogos; você confere e paga no site da CAIXA.</div></div>';
    raiz.innerHTML = html;
  }

  function aoClicar(ev) {
    var b = ev.composedPath()[0];
    var acao = b && b.getAttribute && b.getAttribute('data-a');
    if (!acao) return;
    if (acao === 'enviar') enviar();
    if (acao === 'parar') { pedirParada = true; mensagem = 'Parando depois deste jogo…'; desenhar(); }
    if (acao === 'abrir') location.hash = '#/quina';
    if (acao === 'descartar') { NTQuina.gravarFila(null).then(function () { mensagem = ''; enviadosAgora = 0; desenhar(); }); }
    if (acao === 'ok') { mensagem = ''; desenhar(); }
    if (acao === 'fechar') { fechado = true; if (host) host.remove(), host = null; }
  }

  window.addEventListener('hashchange', function () { irParaQuinaSePreciso(); desenhar(); });
  chrome.storage.onChanged.addListener(function (mud, area) {
    if (area === 'local' && mud[NTQuina.CHAVE] && estado !== 'enviando') { fechado = false; desenhar(); }
  });
  irParaQuinaSePreciso();
  // o site às vezes só troca para #/home depois de terminar de carregar: confere de novo por alguns segundos
  var tentativas = setInterval(function () {
    if (Date.now() - abriuEm > JANELA_IR_QUINA) { clearInterval(tentativas); return; }
    irParaQuinaSePreciso();
  }, 1000);
  desenhar();
})();
