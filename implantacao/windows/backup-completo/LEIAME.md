# Backup completo da Quina Premium

Scripts para guardar e devolver a Quina inteira (C:\QuinaPremium). Ficam em `C:\QuinaPremium-backups`.
Não mexem na Lotofácil nem na Mega.

| Script | O que faz |
|---|---|
| `fazer-backup-completo.ps1 -Nome <nome>` | Copia a pasta inteira (inclui config.json), gera `QuinaPremium.zip`, `manifesto-sha256.csv` (cada arquivo), `QuinaPremium.zip.sha256`, `codigo.bundle` (histórico git), `tarefas\*.xml` (4 tarefas agendadas) e `info.txt`; copia tudo para `OneDrive\Backup Nova Tanabi Premium Quina\Completo\<nome>`. Não para nada. |
| `testar-restauro.ps1 -Pasta <pasta do backup>` | Confere o zip, descompacta em `C:\QuinaPremium-teste-restauro`, confere cada SHA-256, sobe a cópia na porta 8790 (só localhost, sem link, sem tarefas), compara `/v1/saude` com a produção e apaga a cópia. Grava `TESTE-RESTAURO-APROVADO.txt` ou `-REPROVADO.txt`. |
| `voltar-versao.ps1 -Pasta <pasta do backup> [-TambemDados]` | Guarda o estado atual, devolve app, servidor, codigo e scripts do backup e reinicia o servidor pelo vigia. Mantém dados, config, estado e logs, a menos que use `-TambemDados`. |

Restaurar uma tarefa agendada: `Register-ScheduledTask -Xml (Get-Content '<arquivo>.xml' -Raw) -TaskName '<nome>'` (como administrador).
Restaurar o código num PC novo: `git clone codigo.bundle codigo`.
