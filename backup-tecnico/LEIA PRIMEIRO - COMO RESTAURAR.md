# LEIA PRIMEIRO - COMO RESTAURAR o Quina-Vision (projeto Quina Premium)

Backup técnico feito em **{{DATA_BACKUP}}** (horário de Brasília). Versão do app no ar: commit **d252d68** (PR 17, nome e ícone Quina-Vision). Último concurso no banco: **{{ULTIMO_CONCURSO}}**.

> **ATENÇÃO: este guia contém senhas e segredos** (seção 9). Não envie para clientes nem publique.
> Este guia foi escrito para que **qualquer Claude, em qualquer chat novo, de qualquer usuário**, consiga restabelecer tudo sozinho. Siga na ordem.

---

## 1. Objetivo do projeto e regras do Antonio

**Lema:** app Quina Premium atualizado e no ar para os clientes. Sempre manter o app apto para uso, com os resultados em dia.

- A Quina Premium (nome no app desde 23/12/2026: "Quina-Vision", by Lotérica Nova Tanabi, assinatura LotoVision) é um app de estudos e geração de jogos da Quina da Lotérica Nova Tanabi. **Os clientes geram os jogos**; o nosso papel é manter o app no ar e com os resultados oficiais em dia (a estatística depende disso).
- **Sempre conferir se o link dos clientes mudou** (C:\QuinaPremium\link.txt). Se mudou, avisar o Antonio com o link novo.
- **Verificações e relatórios cobrem só a Quina Premium.** Não conferir nem citar a Lotofácil e a Mega-Sena (outros projetos). Nunca alterar arquivos da Lotofácil (C:\NovaTanabiPremium, porta 8787) nem da Mega (C:\MegaSenaPremium, porta 8788): só leitura.
- **Backup antes de publicar** qualquer mudança.
- **Merge de pull request só com "sim" explícito do Antonio.**
- O Antonio fala português. Respostas curtas, em frases completas.
- Na Área de Trabalho, tudo da Quina fica em uma pasta só, `Quina- LotoVision`; fora dela, só o atalho do app e a `EXTENSÃO QUINA`, que o Chrome usa (pedido do Antonio em 23/12/2026). Não mexer em nada de outros projetos.
- Não mexer na configuração do Desktop Commander (pode ser de outro projeto).

**Decisões importantes já tomadas**
- Concursos especiais (São João, Quina Friday) contam como normais no banco e na estatística (mesma numeração da CAIXA e do CoLoGa).
- Horário do sorteio: seg-sáb 21h, domingo 11h (24/12 17h, 25/12 sem sorteio). O vigia começa a buscar 30 min depois e repete a cada 10 min. Aviso de atraso só 1h30 depois do sorteio.
- Resultados só entram quando a CAIXA e uma fonte de conferência batem (fonte 2 loteriascaixa-api; reserva fonte 3 api.guidi.dev.br). Divergência bloqueia.
- PR 8 (perguntar pelo número seguinte) fica aberto e parado: o Antonio prefere esperar a CAIXA.
- Filtros (PR 15): 54 filtros, todos ≥95% em 300 e 1.000 concursos. Reis e Rainhas = tolerância (Arthur 0, Antônio 1, Laura 2, Luana 3 pedras reprovadas).
- Regra das 4 linhas: vezes que a dezena saiu nos últimos 10 concursos: L01 = 3, L02 = 2, L03 = 1, L04 = 0.
- Estatística (PR 16, 21/12): ciclos lado a lado, equalizador e combinações em recorde. Limite de consultas: 900/min geral, 150/min nas pesadas.
- Nome e ícone (PR 17, 23/12): Quina-Vision em tudo que o cliente vê; "Lotérica Nova Tanabi" fica. Ícones originais em `marca/` no GitHub. Nomes internos (mensagens nt-quina-*, chaves ntq-*, pastas C:\QuinaPremium) não mudam.
- O backup anterior só pode ser apagado com autorização por escrito do Antonio.
- Volante da Quina: 10 dezenas por linha em toda grade, inclusive no celular.
- Código VIP dos clientes vale até {{VIP_VALIDO_ATE}}; há lembrete para perguntar ao Antonio se renova.

---

## 2. Como as partes se conectam

```
                 GitHub  EngenheiroArthur/quina-premium  (ramo main = versão oficial)
                                   │ git fetch (atualizar-codigo.ps1)
                                   ▼
 ┌──────────────────────── PC HOUSE (Windows, usuário "Arthur hoppner") ───────────────────────┐
 │ C:\QuinaPremium                                                                             │
 │   codigo\  (cópia do GitHub) ──npm run build──► app\ (site pronto: index.html + assets)     │
 │   servidor\src (Node 24 roda .ts direto) ◄── dados\ (resultados, prêmios, convites, uso)    │
 │        │ porta 8789 (localhost)                                                             │
 │        ├──► atalho "Quina-Vision.lnk" na Área de Trabalho (localhost:8789)           │
 │        └──► cloudflared (Quick Tunnel, grátis, sem conta) ──► link https://….trycloudflare.com
 │                                                     │ (muda a cada reinício; fica em link.txt)
 │ Tarefas agendadas: Servidor (ao ligar) · Vigiar (10 min) · Atualizar resultados · Backup    │
 │ Resultados: API CAIXA ──conferida por── loteriascaixa-api / api.guidi.dev.br                │
 └─────────────────────────────────────────────────────────────────────────────────────────────┘
          │ OneDrive (Área de Trabalho sincronizada)                 ▲
          ▼                                                          │ clientes (celular/PC) abrem o link
 ┌──── PC ARTHUR (Windows, usuário "WindowS") ────┐            Extensão Chrome/Edge "Quina-Vision"
 │ Estudos (planilha, .clg), extensão do Chrome   │            põe os jogos no carrinho da CAIXA
 │ iCloud: Lotérica\RESULTADOS (referência)       │
 └────────────────────────────────────────────────┘
```

---

## 3. Onde fica cada coisa

### PC House (servidor do app)
| O quê | Caminho |
|---|---|
| Instalação do app | `C:\QuinaPremium` |
| Código (git, ramo main) | `C:\QuinaPremium\codigo` |
| Site publicado (o que os clientes veem) | `C:\QuinaPremium\app` |
| Servidor | `C:\QuinaPremium\servidor\src` |
| "Banco" (dados) | `C:\QuinaPremium\dados` (resultados.json, premios.json, convites.json, uso.json, situacao-resultados.json, filtros.clg, codinomes.json, plano-gratis.json, acertos-base.json, matrizes\) |
| Segredos | `C:\QuinaPremium\config.json` |
| Conversa entre servidor, túnel e vigia | `C:\QuinaPremium\estado` (cuidador.txt, tunel.txt, servidor.txt, reiniciar.pedido, religar-link.pedido, atualizando.lock) |
| Registros | `C:\QuinaPremium\logs` (tunel-reinicios.log, iniciar.log, vigia.log, atualizacao.log, backup.log, ligar-com-windows.log) |
| Link atual dos clientes | `C:\QuinaPremium\link.txt` e `Quina - link da internet.url` |
| Backups manuais | `C:\QuinaPremium\backups-manuais` |
| Backups completos antes de cada publicação | `C:\QuinaPremium-backups\antes-*` (scripts: fazer-backup-completo, testar-restauro, voltar-versao) |
| Backup diário automático dos dados | `C:\Users\Arthur hoppner\OneDrive\Backup Nova Tanabi Premium Quina\<data>` (14 últimos) |
| Área de Trabalho (OneDrive) | `C:\Users\Arthur hoppner\OneDrive\Área de Trabalho` |
| Atalhos na Área de Trabalho | `Quina-Vision.lnk` (abre `chrome.exe --app=http://localhost:8789`, ícone `C:\QuinaPremium\quina-vision.ico`) e `Quina-Vision - link da internet.url` (recriado quando o link muda) |
| Extensão do Chrome | `EXTENSÃO QUINA` na Área de Trabalho (o Chrome lê dali; não mover nem renomear) |
| **Este backup** | `C:\Users\Arthur hoppner\OneDrive\Área de Trabalho\Quina- LotoVision` |
| Programas | Node `v24.23.0`, Git `C:\Program Files\Git\cmd\git.exe`, cloudflared `C:\Program Files (x86)\cloudflared\cloudflared.exe` |

### PC Arthur (estudos)
| O quê | Caminho |
|---|---|
| Estudo da Quina | `C:\Users\WindowS\Documents\Quina Premium` (Estudo Quina Nova Tanabi.xlsx, filtros-sugeridos.clg, baixar_resultados.ps1, copiar_fontes.ps1, dados\, fontes\) |
| Referência do Antonio (iCloud) | `C:\Users\WindowS\iCloudDrive\Lotérica\RESULTADOS\2026\Novembro\Quina` (quina 2026.clg, Cálculo Acerto Quina.xlsx, Planilha de Conferência Quina 1.200.xlsx, 1200.txt, 1682.txt) |
| Jogos do Antonio | `C:\Users\WindowS\OneDrive\Área de Trabalho\02 - LOTÉRICA NOVA TANABI\Jogos\quina 2026.clg` |
| Extensão carregada no Chrome (modo desenvolvedor) | `C:\Users\WindowS\OneDrive\Área de Trabalho\EXTENSÃO QUINA` (não mover nem renomear: o Chrome lê dali) |

### Nuvem
- **GitHub:** https://github.com/EngenheiroArthur/quina-premium (privado; conta EngenheiroArthur). `main` = versão no ar.
- **OneDrive:** a Área de Trabalho dos dois PCs é a mesma pasta sincronizada.
- **iCloud:** pasta Lotérica\RESULTADOS (referência dos estudos).
- **Projeto no Claude:** "Quina Premium" (arquivos do projeto em `quina/`: PDFs dos filtros, planilhas, extensão). Cópia em `07 Arquivos do projeto Claude`.
- **Claude Docs:** passo a passo da extensão: https://claude.ai/artifact/RuxuHyKFeBrKKS8ebcas35 · proposta LotoVision: https://claude.ai/artifact/66hd8qAkgCfciEMxXn47aW (o app em si NÃO é artifact).

---

## 4. PCs envolvidos

| Nome | Usuário do Windows | deviceId do Desktop Commander | Papel |
|---|---|---|---|
| **HOUSE** | `Arthur hoppner` | `6a809c96-73a6-4924-8d32-b3517da6b4d5` | Roda o app 24 h (servidor, link, tarefas). PC principal. |
| **ARTHUR** | `WindowS` | `41e7b9ad-8157-4033-a38c-9663217ce396` | Estudos, planilhas, extensão do Chrome. |
| ARTHUR (antigo) | — | `63219cff-5034-425f-97a9-c8af7b22e856` | Offline desde novembro; não usar. |

Dicas do Desktop Commander no House: use `shell: "powershell.exe"` (aceita `$` direto). `write_file` só grava em pastas permitidas (não inclui C:\QuinaPremium); para gravar ali use PowerShell. Comandos longos voltam com `call_id`: leia com `get_tool_result`. Scripts .ps1 precisam de `-ExecutionPolicy Bypass`. Não encadeie `atualizar-codigo.ps1` e `verificar-versao.ps1` no mesmo processo.

---

## 5. Tarefas agendadas (PC House)

| Nome | Quando | Script | Modo |
|---|---|---|---|
| `QuinaPremium - Servidor` | ao ligar o Windows (1 min depois), fica Running | `C:\QuinaPremium\iniciar.ps1` | S4U (sem login) |
| `QuinaPremium - Vigiar servidor` | a cada 10 min | `C:\QuinaPremium\vigiar.ps1` | S4U |
| `QuinaPremium - Atualizar resultados` | 21h30, 22h30, 23h30 (semanal) e 9h todo dia | `C:\QuinaPremium\atualizar.ps1` | S4U |
| `QuinaPremium - Backup` | todo dia 10h | `C:\QuinaPremium\backup.ps1` | usuário |

Todas: `powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "<script>"`.

**Reinstalar** (PowerShell como administrador):
- Do zero: `powershell -ExecutionPolicy Bypass -File C:\QuinaPremium\codigo\implantacao\windows\instalar.ps1` (cria as 4 tarefas) e depois `C:\QuinaPremium\ligar-com-windows.ps1` (põe em S4U; o instalar já chama).
- Pelos XML deste backup: rode `03 Tarefas agendadas\reinstalar-tarefas.ps1` como administrador (não substitui tarefa existente), ou à mão: `Register-ScheduledTask -Xml (Get-Content '<arquivo>.xml' -Raw) -TaskName '<nome>'`. Em outro PC/usuário, troque o `<UserId>` do XML ou rode `ligar-com-windows.ps1` depois.
- No modo S4U o Desktop Commander não vê os processos. Para reaplicar o iniciar.ps1: `Stop-ScheduledTask` e `Start-ScheduledTask 'QuinaPremium - Servidor'`. Para trocar o link: criar `C:\QuinaPremium\estado\religar-link.pedido`.

---

## 6. Scripts

| Script (em C:\QuinaPremium) | O que faz |
|---|---|
| `instalar.ps1` | Instala do zero: clona o GitHub, cria config.json com segredos novos, copia dados iniciais, instala cloudflared (winget), monta o app e cria as 4 tarefas. |
| `iniciar.ps1` | Liga o servidor (porta 8789) e o túnel Cloudflare; grava link.txt e os atalhos do link; fica cuidando do link (batida a cada 20 s). `-SoTunel` liga só o link. |
| `vigiar.ps1` | A cada 10 min: confere link e servidor pela rede, religa o que caiu, atende reinício pedido, e busca o resultado pelo calendário da CAIXA. |
| `atualizar.ps1` | Busca concursos novos (`node servidor\src\jobs\update.ts dados\resultados.json`), com trava `estado\atualizando.lock`. Log em atualizacao.log. |
| `atualizar-codigo.ps1` | Publica: baixa o `main` do GitHub, `npm install` + `npm run build`, copia app/servidor/scripts e pede reinício ao vigia (o link não muda). Se o PR mudou o próprio script, rodar 2 vezes. |
| `verificar-versao.ps1` | Só lê: confere se localhost e o link entregam o app recém-montado. |
| `backup.ps1` | Cópia diária de `dados\` para o OneDrive (14 últimas). |
| `ligar-com-windows.ps1` | Põe Servidor, Vigiar e Atualizar em S4U (ligam sem login). Pede administrador. |
| `C:\QuinaPremium-backups\fazer-backup-completo.ps1 -Nome X` | Backup completo (zip, SHA-256, codigo.bundle, tarefas XML) também no OneDrive. **Armadilha:** move a etiqueta git `antes-lotovision-2026-12`; recolocar em 44d11e5. |
| `C:\QuinaPremium-backups\testar-restauro.ps1 -Pasta X` | Testa um backup na porta 8790 e grava APROVADO/REPROVADO. |
| `C:\QuinaPremium-backups\voltar-versao.ps1 -Pasta X [-TambemDados]` | Volta app/servidor/código de um backup. |
| `11 Scripts deste backup\montar-backup-house.ps1` e `trocar-backup-house.ps1` | Refazem este backup: o primeiro monta numa pasta provisória, o segundo confere e troca o conteúdo desta pasta (o antigo é copiado e conferido em `-Guardar` antes de sair). `montar-backup-arthur.ps1` recopia os estudos do PC Arthur. |
| `10 - Programas e restauracao rapida\RESTAURAR-RAPIDO.ps1` | Restaura a Quina num PC sem C:\QuinaPremium e mostra o link novo (não testado de verdade). |

No repositório: `server/` (motor, API, resultados), `app/` (React + Vite), `extensao/` (Chrome/Edge), `planilha/` (gerador da planilha), `implantacao/windows/` (os scripts acima), `web/` (versão de teste).

---

## 7. O app

| Item | Valor |
|---|---|
| Tipo | **Servidor próprio no PC House** (Node + React/Vite). **Não é um artifact do Claude**: não tem slug nem db de artifact. |
| Link dos clientes | {{LINK_ATUAL}} (Cloudflare Quick Tunnel; muda a cada reinício do PC) |
| Link no House | http://localhost:8789 |
| Versão | commit d252d68 (23/12/2026), ramo main |
| index.html publicado | SHA-256 {{SHA_INDEX}} |
| Capabilities | `01 App - codigo\capabilities.json` (portas, rotas da API, fontes de resultados, tarefas, extensão) |
| "Banco" (db) | arquivos JSON em `C:\QuinaPremium\dados`; exportação única em `01 App - codigo\banco-db-export.json` |
| Saúde | `http://localhost:8789/v1/saude` → `{"ok":true,"ultimoConcurso":N}` |

**Publicar do zero (PC novo com Windows):**
1. Instale Git, Node 22.18+ (o House usa v24.23.0) e cloudflared (`winget install --id Cloudflare.cloudflared -e`).
2. **Mais rápido de todos:** rode `10 - Programas e restauracao rapida\RESTAURAR-RAPIDO.ps1` (copia a pasta 02 para C:\QuinaPremium, usa o node.exe e o cloudflared.exe do backup se o PC não tiver, liga o servidor e mostra o LINK NOVO). Ele para sozinho se C:\QuinaPremium já existir. **Ainda não foi testado de verdade**, porque a Quina está no ar no House. Depois instale Node e cloudflared de verdade e rode `03 Tarefas agendadas\reinstalar-tarefas.ps1` e `ligar-com-windows.ps1` (administrador).
   Caminho manual (com os dados): copie a pasta `02 PC House - C_QuinaPremium` deste backup para `C:\QuinaPremium` (ela já tem app montado, servidor, dados, config.json e scripts; o servidor não precisa de `npm install`). Depois rode como administrador `C:\QuinaPremium\codigo\implantacao\windows\instalar.ps1` (ele não sobrescreve config.json nem dados existentes e cria as tarefas). Se a pasta `codigo` não vier, recrie com `git clone codigo.bundle C:\QuinaPremium\codigo` ou do GitHub.
3. Caminho limpo (sem cópia): `git clone https://github.com/EngenheiroArthur/quina-premium C:\QuinaPremium\codigo`, rode `instalar.ps1`, depois copie os arquivos de `dados\` deste backup (principalmente convites.json, resultados.json, premios.json, uso.json) e o `config.json` (para os clientes não precisarem entrar de novo).
4. Rode `C:\QuinaPremium\iniciar.ps1` (ou `Start-ScheduledTask 'QuinaPremium - Servidor'`). O link novo aparece em `link.txt`.
5. Rode `verificar-versao.ps1`. Abra o link, entre com o código de admin e confira o último concurso.
6. **Avise o Antonio com o link novo** (ele repassa aos clientes).

Para montar só o app: `cd codigo\app; npm install; npm run build` → `dist\` vai para `C:\QuinaPremium\app`.

---

## 8. Uso no dia a dia

- **Conferência padrão** ("o app está apto?"): `Invoke-RestMethod http://localhost:8789/v1/saude`; abrir o link de `link.txt` e conferir que responde com o mesmo último concurso da CAIXA (`Invoke-RestMethod https://servicebus2.caixa.gov.br/portaldeloterias/api/quina`, só do House); comparar `link.txt` com o último link informado. Se mudou, avisar o Antonio.
- **Resultado atrasado:** ver `logs\vigia.log` e `dados\situacao-resultados.json`. O servidor relê resultados em até 30 s. Em domingo de manhã, se o "último" da CAIXA não andar, o concurso pode ser colocado à mão (método em backups-manuais\antes-7185-2026-12-13).
- **Publicar mudança:** backup completo → merge do PR (com "sim" do Antonio) → `atualizar-codigo.ps1` → em outra chamada `verificar-versao.ps1` → conferir link.
- **Renovar VIP:** editar `validoAte` em `dados\convites.json` (UTF-8 sem BOM; o servidor relê em até 10 min), guardando cópia antes em backups-manuais.
- **"Pode apostar?":** conferir se os filtros do dia batem (o servidor recalcula em memória; o `dados\filtros.clg` tem dezenas antigas de propósito) e se a tela de jogos foi aberta depois do último concurso (`dados\uso.json`).

---

## 9. Senhas e dados de acesso (CONFIDENCIAL)

| O quê | Valor |
|---|---|
| Código de administração (Antonio) | `{{CODIGO_ADMIN}}` |
| Código VIP dos clientes | `{{CODIGO_VIP}}` (válido até {{VIP_VALIDO_ATE}}) |
| config.json → segredoToken | `{{SEGREDO_TOKEN}}` |
| config.json → segredoWebhook | `{{SEGREDO_WEBHOOK}}` |
| config.json → porta / ramo | 8789 / main |
| GitHub | conta **EngenheiroArthur** (login pelo Git Credential Manager do House; senha não fica guardada aqui) |
| Cloudflare | não precisa de conta (Quick Tunnel) |
| Desktop Commander | conta do Antonio em https://mcp.desktopcommander.app/ (deviceIds na seção 4) |

Se o config.json se perder, o `instalar.ps1` gera outro; os clientes só precisam entrar de novo com o código.

---

## 10. O que tem nesta pasta

| Pasta/arquivo | Conteúdo |
|---|---|
| `LEIA PRIMEIRO - COMO RESTAURAR.md` | este guia |
| `Quina- LotoVision - TUDO.zip` | tudo desta pasta num arquivo só |
| `SHA256.txt` | SHA-256 de cada arquivo da pasta |
| `01 App - codigo` | `quina-premium-app.zip` (index.html publicado, app montado, código-fonte, codigo.bundle, capabilities.json, banco-db-export.json) e os mesmos arquivos soltos |
| `02 PC House - C_QuinaPremium` | cópia de C:\QuinaPremium (sem node_modules) com config.json, dados, logs, estado, backups-manuais |
| `03 Tarefas agendadas` | as 4 tarefas em XML e `reinstalar-tarefas.ps1` (administrador) |
| `04 Atalhos e links` | atalhos .lnk/.url da Área de Trabalho e da pasta do app |
| `05 Scripts de backup (C_QuinaPremium-backups)` | scripts e lista dos backups completos (os backups em si ficam no House e no OneDrive) |
| `06 EXTENSÃO QUINA (cópia)` | cópia da extensão "Quina-Vision - Enviar ao carrinho"; a que o Chrome usa é a `EXTENSÃO QUINA` da Área de Trabalho |
| `07 Arquivos do projeto Claude` | PDFs dos filtros, planilhas, imagens, extensão (.zip) |
| `08 Memoria do projeto Claude` | anotações que o Claude guardou durante o projeto |
| `09 PC Arthur - estudos e planilhas` | Documentos\Quina Premium, referência do iCloud, quina 2026.clg |
| `10 - Programas e restauracao rapida` | `programas\node.exe` (roda o servidor) e `programas\cloudflared.exe` (cria o link), `RESTAURAR-RAPIDO.ps1` (restaura tudo e mostra o link novo) e `LEIA - PROGRAMAS NECESSARIOS.txt` |
| `11 Scripts deste backup` | scripts que montaram este backup |

---

## 11. Texto pronto para colar num chat novo

Copie o texto abaixo e cole num chat novo do Claude (de preferência com o Desktop Commander conectado aos PCs e o GitHub EngenheiroArthur/quina-premium), anexando o arquivo `LEIA PRIMEIRO - COMO RESTAURAR.md` e, se possível, o `Quina- LotoVision - TUDO.zip`:

```
Olá, Claude. Sou o Antonio, da Lotérica Nova Tanabi. Preciso restabelecer o projeto "Quina Premium" (app LotoVision da Quina).
Anexei o guia "LEIA PRIMEIRO - COMO RESTAURAR.md" e o backup completo. Leia o guia inteiro antes de fazer qualquer coisa e siga as minhas regras dele:
- fale comigo em português;
- o objetivo é manter o app Quina Premium no ar para os clientes, com os resultados em dia;
- sempre confira se o link dos clientes mudou e me avise o link novo;
- verificações e relatórios só da Quina Premium; nunca altere nada da Lotofácil nem da Mega-Sena;
- backup antes de publicar; merge só com o meu "sim";
- não apague nem mova nada meu: faça cópias.
Primeiro me diga em poucas linhas o que entendeu do guia e o estado atual: o app está no ar (localhost:8789 e link)? Qual o último concurso? O link mudou?
Os PCs têm o Desktop Commander: House (servidor) e Arthur (estudos), com os deviceIds no guia.
```
