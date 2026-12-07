// Nova Tanabi Premium Quina - leitura e conferência dos jogos (usado pela ponte, pelo site da CAIXA e pela janelinha).
// Um jogo da Quina tem de 5 a 15 dezenas diferentes, de 1 a 80.
var NTQuina = (function () {
  var MIN = 5, MAX = 15, MAIOR = 80;
  var CHAVE = 'ntQuinaFila';       // jogos esperando para ir ao carrinho
  var CHAVE_IR = 'ntQuinaIrAte';   // até quando (hora) levar o jogador direto para a Quina ao abrir o site

  function conferir(jogo) {
    if (!Array.isArray(jogo)) return null;
    var nums = [];
    for (var i = 0; i < jogo.length; i++) {
      var n = Number(jogo[i]);
      if (!Number.isInteger(n) || n < 1 || n > MAIOR || nums.indexOf(n) >= 0) return null;
      nums.push(n);
    }
    if (nums.length < MIN || nums.length > MAX) return null;
    return nums.sort(function (a, b) { return a - b; });
  }

  // Aceita lista de listas (vinda do app) e devolve só os jogos válidos.
  function normalizar(lista) {
    var jogos = [], recusados = 0;
    (Array.isArray(lista) ? lista : []).forEach(function (j) {
      var ok = conferir(j);
      if (ok) jogos.push(ok); else recusados++;
    });
    return { jogos: jogos, recusados: recusados };
  }

  // Lê texto colado ou o .txt baixado do app: uma linha por jogo.
  // Ignora linhas de comentário (//) e o começo "Volante 1 - Jogo 2:".
  function lerTexto(texto) {
    var jogos = [], recusados = 0;
    String(texto || '').split(/\r?\n/).forEach(function (linha) {
      linha = linha.trim();
      if (!linha || linha.indexOf('//') === 0) return;
      var p = linha.lastIndexOf(':');
      if (p >= 0) linha = linha.slice(p + 1);
      var nums = linha.match(/\d+/g);
      if (!nums) return;
      var ok = conferir(nums.map(Number));
      if (ok) jogos.push(ok); else recusados++;
    });
    return { jogos: jogos, recusados: recusados };
  }

  function p2(n) { return (n < 10 ? '0' : '') + n; }

  var area = (typeof chrome !== 'undefined' && chrome.storage) ? chrome.storage.local : null;
  function ler(chave) {
    return new Promise(function (ok) {
      if (!area) return ok(null);
      area.get(chave, function (r) { ok((r && r[chave]) || null); });
    });
  }
  function lerFila() { return ler(CHAVE); }
  // Gravar jogos novos também liga o "levar direto para a Quina" por 1 hora (cobre o login na CAIXA).
  function gravarFila(fila, novos) {
    return new Promise(function (ok) {
      if (!area) return ok();
      if (!fila || !fila.jogos || !fila.jogos.length) { area.remove([CHAVE, CHAVE_IR], ok); return; }
      var o = {}; o[CHAVE] = fila;
      if (novos) o[CHAVE_IR] = Date.now() + 60 * 60 * 1000;
      area.set(o, ok);
    });
  }
  function irAte() { return ler(CHAVE_IR).then(function (v) { return Number(v) || 0; }); }

  return { MIN: MIN, MAX: MAX, conferir: conferir, normalizar: normalizar, lerTexto: lerTexto, p2: p2, lerFila: lerFila, gravarFila: gravarFila, irAte: irAte, CHAVE: CHAVE };
})();
