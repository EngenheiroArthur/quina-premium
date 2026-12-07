// Nova Tanabi Premium Quina - ponte entre o app e a extensão.
// Roda nas páginas do app. Só recebe jogos; nunca lê nada da página nem da conta do jogador.
// Usa nomes próprios da Quina, para não se misturar com a extensão da Lotofácil se as duas estiverem instaladas.
(function () {
  var VERSAO = chrome.runtime.getManifest().version;
  document.documentElement.setAttribute('data-nt-quina-extensao', VERSAO);

  function responder(dados) {
    window.postMessage(Object.assign({ origem: 'nt-quina-extensao', versao: VERSAO }, dados), location.origin);
  }

  window.addEventListener('message', function (ev) {
    if (ev.source !== window || !ev.data || ev.data.origem !== 'nt-quina-app') return;
    if (ev.data.tipo === 'ping') { responder({ tipo: 'pong' }); return; }
    if (ev.data.tipo !== 'enviar') return;
    var r = NTQuina.normalizar(ev.data.jogos);
    if (!r.jogos.length) { responder({ tipo: 'recebido', ok: false, qtd: 0, recusados: r.recusados }); return; }
    NTQuina.gravarFila({ jogos: r.jogos, total: r.jogos.length, criado: Date.now() }, true).then(function () {
      responder({ tipo: 'recebido', ok: true, qtd: r.jogos.length, recusados: r.recusados });
    });
  });
})();
