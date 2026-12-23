---
name: extensao-carrinho-quina
description: Extensão "Enviar ao carrinho da CAIXA" da Quina: onde está, status, testes
---
- Pasta extensao/ do repo quina-premium. PR 2 juntado (932abeb) e PUBLICADO no House em 07/12/2026 a pedido do Antonio, verificado. Backup antes: C:\QuinaPremium-backups\antes-carrinho-2026-12-07 (+OneDrive), restauro APROVADO, etiqueta git local antes-carrinho-2026-12-07. Antonio já instalou a extensão (modo desenvolvedor) e vai testar pelo link do cliente. Molde: C:\NovaTanabiPremium\codigo\extensao (Lotofácil, só leitura).
- Nomes próprios para conviver com a da Lotofácil: mensagens nt-quina-app / nt-quina-extensao, atributo data-nt-quina-extensao, chave ntQuinaFila, quadro no canto esquerdo.
- Volante da Quina (QuinaView.html da CAIXA, 07/12/2026): a#n01..n80, 5 a 15 números, mesmos ids da Lotofácil (#limparvolante, #aumentarnumero, #colocarnocarrinho). Rotas #/quina e #/quina/especial.
- Depois do login: se a página abre na inicial em até 12 s, com jogos enviados há menos de 1 h, vai para #/quina.
- App: botão e cartão só no computador (ehComputador em EnviarCaixa.tsx).
- Zip para teste: /mnt/project-files/quina/extensao/nt-quina-extensao-1.0.0.zip. Passo a passo em Claude Doc https://claude.ai/artifact/RuxuHyKFeBrKKS8ebcas35
- Para ler o site da CAIXA: a nuvem é bloqueada; baixar pelo House (PowerShell -EncodedCommand evita problema de aspas).
- Pendente: teste real do Antonio; depois backup + merge + publicar; depois lojas Chrome/Edge (trocar no app "peça o arquivo" pelos links das lojas).
