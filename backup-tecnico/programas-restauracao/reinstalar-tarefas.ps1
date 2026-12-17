# Reinstala as 4 tarefas agendadas da Quina Premium a partir dos XML desta pasta (precisa de administrador).
# Nao substitui tarefa que ja exista (avisa e pula). Troca o usuario do XML pelo usuario atual.
# Depois rode C:\QuinaPremium\ligar-com-windows.ps1 para as tarefas ligarem sem login (S4U).
param([string]$Usuario)
$ErrorActionPreference = 'Stop'
$eu = [Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $Usuario) { $Usuario = $eu.Name }
if (-not ([Security.Principal.WindowsPrincipal]$eu).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Usuario `"$Usuario`""
  exit
}
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
foreach ($f in Get-ChildItem $aqui -Filter 'QuinaPremium*.xml') {
  $nome = $f.BaseName
  if (Get-ScheduledTask -TaskName $nome -ErrorAction SilentlyContinue) { Write-Output "ja existe, pulei: $nome"; continue }
  [xml]$x = Get-Content $f.FullName -Raw
  $ns = New-Object Xml.XmlNamespaceManager($x.NameTable); $ns.AddNamespace('t', $x.DocumentElement.NamespaceURI)
  foreach ($u in $x.SelectNodes('//t:Principal/t:UserId | //t:Triggers/*/t:UserId', $ns)) { $u.InnerText = $Usuario }
  Register-ScheduledTask -Xml $x.OuterXml -TaskName $nome | Out-Null
  Write-Output "instalada: $nome"
}
Write-Output 'Se alguma falhar: rode C:\QuinaPremium\codigo\implantacao\windows\instalar.ps1 (cria as 4 tarefas) e depois ligar-com-windows.ps1.'
Start-Sleep -Seconds 10
