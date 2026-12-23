---
name: lotovision-marca
description: Integração da marca LotoVision na Quina Premium: regras, proposta e status
---
- LotoVision = marca-mãe (manual Rev.03, 06/12/2026). Entra só como assinatura complementar; cabeçalho, cores, Archivo, gráficos e funções da Quina não mudam. Manter "by Lotérica Nova Tanabi" e o slogan "Inteligência para quem sonha." (o slogan não existia no app antes).
- Canais: lotovision.com.br, instagram.com/lotovision.ia, facebook.com/share/1VL1keRCio/?mibextid=wwXIfr, youtube.com/@lotovisionIA.
- 06/12/2026: Antonio aprovou A (rodapé em todas as telas) + B (cartão Sobre na Conta). PR 1 juntado e PUBLICADO no House em 06/12/2026 (commit 51a8200), verificado. Publicar no House exige merge no main (atualizar-codigo usa config.ramo, padrão main).
- Backup completo feito e testado (APROVADO) em C:\QuinaPremium-backups\antes-lotovision-2026-12-06 e no OneDrive\Backup Nova Tanabi Premium Quina\Completo (inclui config.json, como Antonio pediu: "máximo de arquivos"). Scripts: fazer-backup-completo, testar-restauro (porta 8790), voltar-versao. Etiqueta antes-lotovision-2026-12 só local no House + codigo.bundle (o GitHub recusa etiqueta pela nuvem; git push no House abre o login do Git Credential Manager e trava: usar GIT_TERMINAL_PROMPT=0).
- Desktop Commander no House: write_file só aceita C:\NovaTanabiPremium e PremiumCarStudio; para gravar fora, puxar arquivo do ramo com git fetch + git show. TEMP do House é nome curto 8.3 (ARTHUR~1).
