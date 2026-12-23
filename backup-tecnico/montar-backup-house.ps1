# Monta o BACKUP TECNICO da Quina Premium no House, para a pasta "Quina- LotoVision".
# So CRIA copias: nao apaga, nao move e nao altera nada que ja existe. Nao toca na Lotofacil nem na Mega.
# Uso (PowerShell), nesta ordem, com <provisoria> = pasta nova em %LOCALAPPDATA%\Temp:
#   montar-backup-house.ps1 -Fonte <pasta backup-tecnico> -Destino <provisoria>
#   montar-backup-house.ps1 -Fonte <pasta backup-tecnico> -Destino <provisoria> -SoZip
#   trocar-backup-house.ps1 -Novo <provisoria> -Guardar <pasta nova, fora do Desktop>
param([Parameter(Mandatory)][string]$Fonte, [switch]$SoZip, [Parameter(Mandatory)][string]$Destino)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$R = 'C:\QuinaPremium'
$git = 'C:\Program Files\Git\cmd\git.exe'
$env:GIT_TERMINAL_PROMPT = '0'
$dk = [Environment]::GetFolderPath('Desktop')
$D = $Destino   # pasta provisoria, fora do OneDrive; quem troca a pasta da Area de Trabalho e o trocar-backup-house.ps1
$atual = Join-Path $dk 'Quina- LotoVision'
$EXT = '06 EXTENSÃO QUINA (cópia)'
$TUDO = 'Quina- LotoVision - TUDO.zip'
$sem = New-Object System.Text.UTF8Encoding($false)
$TMP = Join-Path $env:LOCALAPPDATA 'Temp'   # caminho longo (o TEMP do House vem em nome curto 8.3)

function Zipar([string]$pasta, [string]$zip, [string[]]$pular = @()) {
  if (Test-Path $zip) { throw "ja existe: $zip" }
  $fs = [IO.File]::Open($zip, 'CreateNew')
  $za = New-Object IO.Compression.ZipArchive($fs, [IO.Compression.ZipArchiveMode]::Create)
  $pasta = (Get-Item -LiteralPath $pasta).FullName
  try {
    Get-ChildItem $pasta -Recurse -File -Force | Where-Object { $pular -notcontains $_.Name } | ForEach-Object {
      if (-not $_.FullName.StartsWith($pasta + '\')) { throw "caminho inesperado: $($_.FullName)" }
      $rel = $_.FullName.Substring($pasta.Length + 1).Replace('\', '/')
      [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($za, $_.FullName, $rel, [IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
  } finally { $za.Dispose(); $fs.Dispose() }
}
function Sha([string]$p) { (Get-FileHash $p -Algorithm SHA256).Hash }

if ($SoZip) {
  if (Test-Path (Join-Path $D $TUDO)) { throw "o $TUDO ja existe; nada feito" }
  $lista = Get-ChildItem $D -Recurse -File -Force | Where-Object { $_.Name -ne $TUDO -and $_.Name -ne 'SHA256.txt' } |
    ForEach-Object { "$(Sha $_.FullName)  $($_.FullName.Substring($D.Length + 1))" }
  [IO.File]::WriteAllLines((Join-Path $D 'SHA256.txt'), [string[]]$lista, $sem)
  $tmp = Join-Path $TMP "quina-tudo-$(Get-Date -Format yyyyMMddHHmmss).zip"
  Zipar $D $tmp @($TUDO)
  Move-Item $tmp (Join-Path $D $TUDO)
  $z = Get-Item (Join-Path $D $TUDO)
  Write-Output "TUDO.zip: $([math]::Round($z.Length/1MB,1)) MB, $($lista.Count) arquivos, SHA-256 $(Sha $z.FullName)"
  exit 0
}

if (Test-Path $D) { throw "a pasta $D ja existe; nada feito (para nao alterar o que ja existe)" }
$P = @{
  app = '01 App - codigo'; house = '02 PC House - C_QuinaPremium'; tarefas = '03 Tarefas agendadas'; atalhos = '04 Atalhos e links'
  bk = '05 Scripts de backup (C_QuinaPremium-backups)'; desk = $EXT
  proj = '07 Arquivos do projeto Claude'; mem = '08 Memoria do projeto Claude'; arthur = '09 PC Arthur - estudos e planilhas'; prog = '10 - Programas e restauracao rapida'; scr = '11 Scripts deste backup'
}
New-Item -ItemType Directory -Path $D | Out-Null
foreach ($k in $P.Keys) { New-Item -ItemType Directory -Path (Join-Path $D $P[$k]) | Out-Null }
$rel = @()

# 02 - copia de C:\QuinaPremium (sem node_modules)
& robocopy $R (Join-Path $D $P.house) /E /XD node_modules /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
$rel += "02 robocopy C:\QuinaPremium: codigo $LASTEXITCODE (0-7 = ok)"

# 01 - app: index.html publicado, app montado, codigo-fonte, historico git, capabilities, banco
$S = Join-Path $TMP "quina-app-$(Get-Date -Format yyyyMMddHHmmss)"
New-Item -ItemType Directory -Path $S, "$S\app-publicado", "$S\codigo-fonte" | Out-Null
Copy-Item "$R\app\index.html" "$S\index.html"
Copy-Item "$R\app\*" "$S\app-publicado" -Recurse
$tar = Join-Path $TMP 'quina-fonte.tar'
& $git -C "$R\codigo" archive --format=tar -o $tar HEAD
& tar -xf $tar -C "$S\codigo-fonte"; Remove-Item $tar
$ErrorActionPreference = 'Continue'   # o git escreve o progresso no stderr
& $git -C "$R\codigo" bundle create "$S\codigo.bundle" --all 2>&1 | Out-Null
$ErrorActionPreference = 'Stop'
if (-not (Test-Path "$S\codigo.bundle")) { throw 'falhou o git bundle' }
Copy-Item "$Fonte\capabilities.json" $S
& node "$Fonte\exportar-banco.mjs" "$R\dados" "$S\banco-db-export.json"
$commit = (& $git -C "$R\codigo" log -1 --format='%H %ci %s')
$shaPub = Sha "$R\app\index.html"
[IO.File]::WriteAllText("$S\LEIA-ME.txt", "Codigo do app Quina-Vision`r`ncommit: $commit`r`nindex.html publicado SHA-256: $shaPub`r`nMontar: cd codigo-fonte\app; npm install; npm run build (gera dist\ = app-publicado)`r`nRestaurar historico: git clone codigo.bundle codigo`r`n", $sem)
$appZip = Join-Path $D "$($P.app)\quina-premium-app.zip"
Zipar $S $appZip
Copy-Item "$S\index.html", "$S\capabilities.json", "$S\banco-db-export.json", "$S\LEIA-ME.txt" (Join-Path $D $P.app)
Remove-Item $S -Recurse -Force

# conferencia SHA-256 do index.html: zip x publicado x localhost x link dos clientes
$X = Join-Path $TMP "quina-conf-$(Get-Date -Format yyyyMMddHHmmss)"
New-Item -ItemType Directory -Path $X | Out-Null
$za = [IO.Compression.ZipFile]::OpenRead($appZip)
try { [IO.Compression.ZipFileExtensions]::ExtractToFile(($za.Entries | Where-Object FullName -eq 'index.html'), "$X\zip.html") } finally { $za.Dispose() }
$link = ([IO.File]::ReadAllText("$R\link.txt")).Trim()
$shaLocal = ''; $shaLink = ''
try { Invoke-WebRequest 'http://localhost:8789/' -UseBasicParsing -OutFile "$X\local.html"; $shaLocal = Sha "$X\local.html" } catch { $shaLocal = "ERRO $($_.Exception.Message)" }
try { Invoke-WebRequest "$link/" -UseBasicParsing -OutFile "$X\link.html"; $h = [IO.File]::ReadAllText("$X\link.html").Replace("content=`"$link/icone-512", 'content="icone-512'); [IO.File]::WriteAllText("$X\link.html", $h, $sem); $shaLink = Sha "$X\link.html"   # o servidor completa o endereco da imagem da previa } catch { $shaLink = "ERRO $($_.Exception.Message)" }
$shaZip = Sha "$X\zip.html"
Remove-Item $X -Recurse -Force
$igual = ($shaZip -eq $shaPub) -and ($shaLocal -eq $shaPub) -and ($shaLink -eq $shaPub)
$conf = "Conferencia SHA-256 do index.html ($(Get-Date -Format 'dd/MM/yyyy HH:mm'))`r`nzip:        $shaZip`r`npublicado:  $shaPub (C:\QuinaPremium\app\index.html)`r`nlocalhost:  $shaLocal`r`nlink:       $shaLink ($link)`r`nRESULTADO:  $(if ($igual) { 'IDENTICO' } else { 'DIFERENTE' })`r`n"
[IO.File]::WriteAllText((Join-Path $D "$($P.app)\SHA256-index-conferencia.txt"), $conf, $sem)
$rel += $conf

# 03 - tarefas agendadas
Get-ScheduledTask -TaskName 'QuinaPremium*' | ForEach-Object {
  $xml = Export-ScheduledTask -TaskName $_.TaskName -TaskPath $_.TaskPath
  [IO.File]::WriteAllText((Join-Path $D "$($P.tarefas)\$($_.TaskName).xml"), $xml, (New-Object System.Text.UnicodeEncoding($false, $true)))
  $rel += "03 tarefa: $($_.TaskName) ($($_.State))"
}

# 04 - atalhos e links
Get-ChildItem $dk -File | Where-Object { $_.Extension -in '.lnk', '.url' -and $_.Name -like '*Quina*' } | Copy-Item -Destination (Join-Path $D $P.atalhos)
Get-ChildItem $R -File -Filter *.url | Copy-Item -Destination (Join-Path $D $P.atalhos)
Copy-Item "$R\link.txt" (Join-Path $D $P.atalhos)

# 05 - scripts dos backups completos (os backups em si ficam em C:\QuinaPremium-backups e no OneDrive)
if (Test-Path 'C:\QuinaPremium-backups') {
  Get-ChildItem 'C:\QuinaPremium-backups' -File | Copy-Item -Destination (Join-Path $D $P.bk)
  Get-ChildItem 'C:\QuinaPremium-backups' -Directory | ForEach-Object { $f = Get-ChildItem $_.FullName -Recurse -File; "$($_.Name)  $($f.Count) arquivos  $([math]::Round(($f | Measure-Object Length -Sum).Sum/1MB,1)) MB" } |
    Set-Content (Join-Path $D "$($P.bk)\lista-dos-backups-completos.txt") -Encoding UTF8
}

# 06 - copia da extensao: a em uso pelo Chrome e a EXTENSÃO QUINA da Area de Trabalho
$ext = @((Join-Path $dk 'EXTENSÃO QUINA')) | Where-Object { Test-Path -LiteralPath (Join-Path $_ 'manifest.json') } | Select-Object -First 1
if (-not $ext) { throw 'nao achei a pasta da extensao' }
Get-ChildItem -LiteralPath $ext -Force | Copy-Item -Destination (Join-Path $D $P.desk) -Recurse
$rel += "06 extensao copiada de $ext"

# 09 - estudos do PC Arthur: vem da pasta atual (o montar-backup-arthur.ps1 so e preciso se os estudos mudaram)
Get-ChildItem -LiteralPath (Join-Path $atual $P.arthur) -Force | Copy-Item -Destination (Join-Path $D $P.arthur) -Recurse

# 07, 08, 10 - arquivos do projeto Claude, memoria e scripts deste backup
[IO.Compression.ZipFile]::ExtractToDirectory("$Fonte\arquivos-do-projeto.zip", (Join-Path $D $P.proj))
Copy-Item "$Fonte\memoria\*" (Join-Path $D $P.mem)
Copy-Item "$Fonte\montar-backup-house.ps1", "$Fonte\trocar-backup-house.ps1", "$Fonte\montar-backup-arthur.ps1", "$Fonte\exportar-banco.mjs", "$Fonte\capabilities.json" (Join-Path $D $P.scr)

# 10 - programas (node.exe e cloudflared.exe do House) e restauracao rapida
$pp = Join-Path $D "$($P.prog)\programas"; New-Item -ItemType Directory -Path $pp | Out-Null
$node = (Get-Command node -ErrorAction SilentlyContinue).Source; if (-not $node) { $node = 'C:\Program Files\nodejs\node.exe' }
$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source; if (-not $cf) { $cf = "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe" }
Copy-Item $node, $cf $pp
Copy-Item "$Fonte\programas-restauracao\RESTAURAR-RAPIDO.ps1", "$Fonte\programas-restauracao\LEIA - PROGRAMAS NECESSARIOS.txt" (Join-Path $D $P.prog)
Copy-Item "$Fonte\programas-restauracao\reinstalar-tarefas.ps1" (Join-Path $D $P.tarefas)
$rel += "10 programas: node $((Get-Item $node).VersionInfo.ProductVersion), cloudflared $((Get-Item $cf).VersionInfo.ProductVersion)"

# guia com os dados de acesso preenchidos
$cfg = Get-Content "$R\config.json" -Raw | ConvertFrom-Json
$conv = [IO.File]::ReadAllText("$R\dados\convites.json").TrimStart([char]0xFEFF) | ConvertFrom-Json
$adm = @($conv | Where-Object { $_.admin })[0]
$vip = @($conv | Where-Object { $_.codigo -like 'VIP-*' })[0]
$ult = ''; try { $ult = (Invoke-RestMethod 'http://localhost:8789/v1/saude').ultimoConcurso } catch { $ult = '?' }
$g = [IO.File]::ReadAllText("$Fonte\LEIA PRIMEIRO - COMO RESTAURAR.md")
$troca = @{
  '{{DATA_BACKUP}}' = (Get-Date -Format 'dd/MM/yyyy HH:mm'); '{{ULTIMO_CONCURSO}}' = "$ult"; '{{LINK_ATUAL}}' = $link; '{{SHA_INDEX}}' = $shaPub
  '{{CODIGO_ADMIN}}' = "$($adm.codigo)"; '{{CODIGO_VIP}}' = "$($vip.codigo)"; '{{VIP_VALIDO_ATE}}' = "$($vip.validoAte)"
  '{{SEGREDO_TOKEN}}' = "$($cfg.segredoToken)"; '{{SEGREDO_WEBHOOK}}' = "$($cfg.segredoWebhook)"
}
foreach ($k in $troca.Keys) { $g = $g.Replace($k, $troca[$k]) }
[IO.File]::WriteAllText((Join-Path $D 'LEIA PRIMEIRO - COMO RESTAURAR.md'), $g, $sem)

$f = Get-ChildItem $D -Recurse -File -Force
$rel += "Pasta: $D  ($($f.Count) arquivos, $([math]::Round(($f | Measure-Object Length -Sum).Sum/1MB,1)) MB)"
$rel | ForEach-Object { Write-Output $_ }
