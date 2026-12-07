// Janelinha da extensão: guardar jogos colados ou de um .txt e abrir a Quina no site da CAIXA.
(function () {
  var URL_QUINA = 'https://www.loteriasonline.caixa.gov.br/silce-web/#/quina';
  var el = function (id) { return document.getElementById(id); };
  var msg = function (t) { el('msg').textContent = t || ''; };

  function mostrarFila() {
    NTQuina.lerFila().then(function (f) {
      el('fila').innerHTML = f && f.jogos.length ? '<b>' + f.jogos.length + '</b> jogo(s) esperando para ir ao carrinho.' : 'Nenhum jogo esperando.';
    });
  }
  function guardar(texto) {
    var r = NTQuina.lerTexto(texto);
    if (!r.jogos.length) { msg('Não achei jogos válidos. Cada linha precisa ter de 5 a 15 dezenas diferentes, de 01 a 80.'); return; }
    NTQuina.gravarFila({ jogos: r.jogos, total: r.jogos.length, criado: Date.now() }, true).then(function () {
      msg(r.jogos.length + ' jogo(s) guardados' + (r.recusados ? ' (' + r.recusados + ' linha(s) ignoradas por estarem incompletas)' : '') + '. Agora abra a Quina na CAIXA.');
      el('texto').value = '';
      mostrarFila();
    });
  }

  el('guardar').addEventListener('click', function () { guardar(el('texto').value); });
  el('arquivo').addEventListener('change', function (e) {
    var f = e.target.files[0];
    if (!f) return;
    f.text().then(guardar);
    e.target.value = '';
  });
  el('abrir').addEventListener('click', function () { chrome.tabs.create({ url: URL_QUINA }); window.close(); });
  el('descartar').addEventListener('click', function () { NTQuina.gravarFila(null).then(function () { msg('Jogos descartados.'); mostrarFila(); }); });
  mostrarFila();
})();
