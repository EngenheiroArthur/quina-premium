# Extensão "Nova Tanabi Premium Quina - Enviar ao carrinho"

Leva os jogos gerados no app da Quina para o carrinho do site **Loterias Online da CAIXA**
(https://www.loteriasonline.caixa.gov.br). Funciona no Chrome e no Edge do computador
(Manifest V3). No celular não funciona: o app da CAIXA é fechado e o Chrome do celular não
aceita extensões. Por isso o app só mostra o botão no computador.

O jogador entra com a própria conta da CAIXA, confere o carrinho e paga direto à CAIXA.
A extensão **não** lê login, senha, dados da conta nem pagamento, e não chama a API da CAIXA:
ela faz no volante do site o que o jogador faria com o mouse, um jogo por vez.

Feita no mesmo molde da extensão da Lotofácil (app Nova Tanabi Premium), mas independente:
nomes de mensagens, chave de armazenamento e quadro na tela são próprios da Quina, então as
duas podem ficar instaladas juntas sem uma pegar os jogos da outra.

## Como funciona

1. No app, tela **Faça seu jogo**, depois de gerar: botão **Enviar ao carrinho da CAIXA**.
   O app entrega os jogos à extensão (`ponte.js`, via `postMessage`, mensagens `nt-quina-app`
   e `nt-quina-extensao`) e abre a Quina no site da CAIXA.
   Sem o app, dá para colar os jogos ou abrir o `.txt` na janelinha da extensão (`popup.html`).
2. Se o site pedir login, o jogador entra com a conta dele. Quando a página volta do login e
   cai na página inicial, a extensão leva direto para a Quina (`#/quina`). Isso só vale logo
   que a página abre (12 s) e até 1 hora depois de o app enviar os jogos; se o jogador clicar
   em **Início** depois, a extensão não o tira de lá.
3. No volante da Quina aparece o quadro da Nova Tanabi (`caixa.js`, canto inferior esquerdo).
   Ao clicar em **Colocar no carrinho**, para cada jogo: Limpar Volante, ajustar a quantidade
   de números (5 a 15), marcar as dezenas, conferir as marcadas e clicar em **Colocar no Carrinho**.
   As Teimosinhas ficam como o jogador deixou.
4. O jogo só sai da fila quando o site limpa o volante (inclusão aceita). Se a CAIXA mostrar
   qualquer aviso (login, limite do carrinho, horário), a extensão para e espera o jogador.

Elementos do site usados (template `QuinaView.html` da CAIXA, conferido em 07/12/2026):
`ul.escolhe-numero.quina`, `a#n01`…`a#n80` (marcada = classe `selected`), `#limparvolante`,
`#aumentarnumero`, `#diminuirnumero`, `#colocarnocarrinho`; quantidade no primeiro
`#container-volante .numero-item .input-mais-menos span`. Rotas: `#/quina` e `#/quina/especial`
(Quina de São João). Se a CAIXA mudar a página, ajustar `caixa.js`.

## Endereços do app

`ponte.js` só roda em `localhost`, `127.0.0.1` e `*.trycloudflare.com` (o app no PC House,
porta 8789, e o link da internet). Quando o app tiver domínio próprio, incluir o domínio em
`content_scripts` do `manifest.json` e subir a versão.

## Instalar para teste (sem loja)

Chrome: `chrome://extensions` · Edge: `edge://extensions` → ligar *Modo do desenvolvedor* →
*Carregar sem compactação* (Edge: *Carregar descompactada*) → escolher esta pasta.

## Publicar nas lojas

Gerar o pacote: `./empacotar.sh` (cria `nt-quina-extensao-<versão>.zip`). A cada nova versão,
subir `version` no `manifest.json`.

- **Chrome Web Store**: https://chrome.google.com/webstore/devconsole — taxa única de US$ 5
  (a mesma conta de desenvolvedor da extensão da Lotofácil serve). Enviar o .zip, preencher
  descrição, ícone 128×128, ao menos uma captura de tela 1280×800, política de privacidade
  (a extensão não coleta dados) e justificar a permissão `storage` e o acesso ao site da CAIXA.
- **Microsoft Edge Add-ons**: https://partner.microsoft.com/dashboard/microsoftedge — grátis.
  Mesmo .zip e mesmas informações.

Texto de privacidade sugerido: "A extensão guarda no próprio navegador apenas a lista de jogos
enviada pelo app, até eles irem ao carrinho. Não coleta, não envia e não vende dados; não lê
login, senha, dados da conta nem de pagamento."

## Testes

`node extensao/teste/teste-extensao.cjs` abre o Chromium com a extensão e um volante simulado
da Quina (mesmos ids da CAIXA) e confere: a ponte recebe os jogos e recusa os inválidos, não
responde a mensagens da Lotofácil, a página inicial leva à Quina, jogos de 5, 6 e 15 números
entram no carrinho, as Teimosinhas não mudam e a extensão para no aviso de limite.
