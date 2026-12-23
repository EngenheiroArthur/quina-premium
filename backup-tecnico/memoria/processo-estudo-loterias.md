---
name: processo-estudo-loterias
description: Onde ficam os estudos Mega/Quina do Antonio e as regras decifradas dos filtros CoLoGa (.clg): 4 linhas L01–L04, Média Zero, Ciclo, Acerto
---

Estudos feitos por Claude no PC "Arthur" (Windows, home C:\Users\WindowS):
- Mega: Documents\MegaSena Premium (Estudo Mega-Sena Nova Tanabi.xlsx + filtros-sugeridos.clg). Modelo de referência, só leitura.
- Quina: Documents\Quina Premium (feito em 04/12/2026, histórico até concurso 7177, alvo 7178).
- Origens: OneDrive\Área de Trabalho\02 - LOTÉRICA NOVA TANABI\Jogos (mega 2025.clg, quina 2026.clg); Cologa 2025 (Cálculo Acerto Quina.xlsx base 6330).
- Antonio pediu: NUNCA alterar nada da Lotofácil nem da Mega, só ler.
- Pasta de trabalho real do Antonio: C:\Users\WindowS\iCloudDrive\Lotérica\RESULTADOS\<ano>\<Mês>\ (pastas por dia dd-mm da Lotofácil; pastas "Quina" e "dd-mm Mega"). Base da Quina: RESULTADOS\2026\Novembro\Quina (quina 2026.clg do 7173, Cálculo Acerto, Planilha de Conferência). Ele preenche os clg à mão, então pode haver erros.
- O "hub/plugin" era o repositório GitHub do software. Mega = EngenheiroArthur/Mega-Sena-premium, Lotofácil = nova-tanabi-premium (só leitura). Quina = EngenheiroArthur/quina-premium (criado por Antonio em 04/12/2026, commit inicial em main com motor/servidor/app/web/implantação/planilha; Windows em C:\QuinaPremium porta 8789; Lotofácil 8787, Mega 8788). Claude não consegue criar repositório (403), o Antonio cria vazio e Claude conecta.
- Os servidores rodam no PC "House" (Desktop Commander device 6a809c96-73a6-4924-8d32-b3517da6b4d5), não no "Arthur": C:\NovaTanabiPremium 8787, C:\MegaSenaPremium 8788, C:\QuinaPremium 8789 (instalado 04/12/2026, convites em dados\convites.json: Antonio admin + VIP). Link público em <pasta>\link.txt (muda a cada reinício). O convite "clientes especiais" usa o mesmo código nos 3 apps (Quina alinhada em 04/12/2026). Atualizar a Quina no House: rodar `powershell -File C:\QuinaPremium\atualizar-codigo.ps1` (síncrono; Start-Process escondido via Desktop Commander morre ou trava o log) e depois C:\QuinaPremium\verificar-versao.ps1 em OUTRA chamada (encadeados no mesmo processo DC, o verificar nunca roda). Volante da Quina = 10 por linha (01–10 na 1ª linha) em toda grade, inclusive no celular. Atalho da Quina na Área de Trabalho do House: "Nova Tanabi Premium Quina.lnk".

Regras decifradas (batem com os .clg dele):
- L01–L04 ("4 linhas"): vezes que a dezena saiu nos últimos N concursos. Mega N=10 e Quina N=10 (clg de novembro/2026; o de junho/2026 usou 15). L01 = 3+, L02 = 2, L03 = 1, L04 = 0.
- MEDIA ZERO: dezenas com contagem exata = média nos últimos 100 (Mega 10; Quina 6 = floor 6,25).
- CICLO: dezenas que faltam sair no ciclo atual. TOP/DOW 60 (Mega): 10 mais/menos sorteadas nos últimos 60.
- ACERTO k: nº de concursos anteriores com k acertos em comum; faixa escalada pela proporção de concursos.
- CSN = posição lexicográfica (1-based) da combinação.
- Downloads de resultados: rodar no PC (o container bloqueia loteriascaixa-api e caixa.gov.br). Desktop Commander device "Arthur".
