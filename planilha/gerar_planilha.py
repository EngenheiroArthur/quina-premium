"""Gera a planilha de estudo da Quina a partir de server/saida/estudo.json (node src/jobs/estudo.ts)."""
import json, sys
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.formatting.rule import ColorScaleRule

raiz = Path(__file__).resolve().parent.parent
E = json.loads((raiz / 'server/saida/estudo.json').read_text())
R = json.loads((raiz / 'server/data/resultados.json').read_text())
base = json.loads((raiz / 'server/data/acertos-base.json').read_text())
saida = Path(sys.argv[1]) if len(sys.argv) > 1 else raiz / 'planilha/Estudo Quina Nova Tanabi.xlsx'

ROXO, DOURADO, CINZA = '4B2A7B', 'C9A227', 'F2F0F7'
tit = Font(bold=True, size=14, color=ROXO)
cab = Font(bold=True, color='FFFFFF')
fcab = PatternFill('solid', fgColor=ROXO)
fdest = PatternFill('solid', fgColor='FFF4CC')
fcinza = PatternFill('solid', fgColor=CINZA)
borda = Border(*(Side(style='thin', color='D0CCE0'),) * 4)
centro = Alignment(horizontal='center', vertical='center')

def cabecalho(ws, linha, nomes, larguras=None):
    for j, n in enumerate(nomes, 1):
        c = ws.cell(linha, j, n); c.font = cab; c.fill = fcab; c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True); c.border = borda
    if larguras:
        for j, w in enumerate(larguras, 1): ws.column_dimensions[get_column_letter(j)].width = w

wb = Workbook()
ult = E['ultimo']; prox = ult + 1; N = ult - E['de'] + 1
bt_a, bt_s = E['backtest']['atual'], E['backtest']['sugerido']
fa, fs = E['fechamento']['atual'], E['fechamento']['sugerido']
TOTAL = 24040016

# ---------- Resumo ----------
ws = wb.active; ws.title = 'Resumo'
ws['A1'] = 'Estudo Quina · Lotérica Nova Tanabi'; ws['A1'].font = tit
ws['A2'] = f'Histórico até o concurso {ult} ({R[-1]["data"]}). Backtest nos últimos {N} concursos ({E["de"]} a {ult}). Próximo concurso: {prox}.'
ws['A3'] = 'Filtros reduzem a quantidade de jogos; não mudam a chance de cada jogo (1 em 24.040.016).'
ws['A3'].font = Font(italic=True, color='7A1F1F')
cabecalho(ws, 5, ['', 'Filtros atuais (quina 2026.clg)', f'Faixas sugeridas ({round(E["alvo"]*100)}% de cobertura)'], [46, 30, 30])
linhas = [
    ('Resultado real passou em todos os filtros', bt_a['porFalhas'][0], bt_s['porFalhas'][0]),
    ('Passou com até 1 filtro reprovado', sum(bt_a['porFalhas'][:2]), sum(bt_s['porFalhas'][:2])),
    ('Passou com até 2 filtros reprovados', sum(bt_a['porFalhas'][:3]), sum(bt_s['porFalhas'][:3])),
    ('Jogos que sobram das 24.040.016 (tolerância 0)', fa[0], fs[0]),
    ('Jogos que sobram (tolerância 1)', fa[1], fs[1]),
    ('Jogos que sobram (tolerância 2)', fa[2], fs[2]),
]
for i, (r, a, s) in enumerate(linhas, 6):
    ws.cell(i, 1, r).border = borda
    for j, v in ((2, a), (3, s)):
        c = ws.cell(i, j, v); c.border = borda; c.alignment = centro
        if i <= 8: c.value = f'{v} de {N} ({100*v/N:.1f}%)'.replace('.', ',')
        else: c.value = f'{v:,} ({100*v/TOTAL:.2f}%)'.replace(',', 'X').replace('.', ',').replace('X', '.')
ws['A13'] = 'Como ler'; ws['A13'].font = Font(bold=True, color=ROXO)
expl = [
    'Para cada concurso, os filtros foram montados como estariam na véspera (ÚLTIMO CONCURSO, L01–L04, MÉDIA ZERO, CICLO e ACERTO recalculados) e o resultado real foi conferido.',
    'Compare a porcentagem de resultados aprovados com a porcentagem de jogos que sobram: se forem parecidas, o filtro só reduz o volume, como o acaso prevê.',
    'As faixas atuais foram ajustadas olhando o passado recente; as sugeridas cobrem 95% dos últimos concursos em cada filtro (veja a aba Filtros).',
    'Aba Cálculo Acerto: mesma conta da sua planilha (base → proporção → concurso alvo), com a base antiga (2.650) e uma base nova medida nos resultados.',
]
for i, t in enumerate(expl, 14):
    ws.cell(i, 1, '• ' + t).alignment = Alignment(wrap_text=True, vertical='top'); ws.merge_cells(start_row=i, start_column=1, end_row=i, end_column=3); ws.row_dimensions[i].height = 32

# ---------- Cálculo Acerto ----------
ws = wb.create_sheet('Cálculo Acerto')
ws['A1'] = 'Cálculo Acerto Quina'; ws['A1'].font = tit
ws['A2'] = 'Mesma conta da planilha "Cálculo Acerto Quina": % = Min ou Max ÷ concursos da base; faixa no alvo = % × concurso alvo. Mude o concurso alvo (amarelo).'
ws['B4'] = 'Base (concursos)'; ws['C4'] = base['ref']; ws['G4'] = 'Concurso alvo'; ws['H4'] = prox
ws['C4'].fill = fdest; ws['H4'].fill = fdest
for c in ('B4', 'G4'): ws[c].font = Font(bold=True)
cabecalho(ws, 5, ['', 'Acerto', 'Min (base antiga)', 'Max (base antiga)', '%Min', '%Max', 'Min no alvo', 'Max no alvo', '', 'Min medido', 'Max medido', '%Min', '%Max', 'Min no alvo', 'Max no alvo', f'Valor real no {ult}'],
          [3, 12, 16, 16, 10, 10, 13, 13, 3, 13, 13, 10, 10, 13, 13, 16])
ws['J4'] = f'Base nova medida nos últimos {N} concursos (95%), referência'; ws['J4'].font = Font(bold=True)
ws['O4'] = E['novaBase']['ref']; ws['O4'].fill = fdest
cal = {c['nome']: c for c in E['cal']['filtros']}
for i, (k, a, b) in enumerate(base['rows'], 6):
    nb = next(r for r in E['novaBase']['rows'] if r[0] == k)
    ws.cell(i, 2, f'Acerto {k}'); ws.cell(i, 3, a); ws.cell(i, 4, b)
    ws.cell(i, 5, f'=C{i}/$C$4'); ws.cell(i, 6, f'=D{i}/$C$4')
    ws.cell(i, 7, f'=ROUND(E{i}*$H$4,0)'); ws.cell(i, 8, f'=ROUND(F{i}*$H$4,0)')
    ws.cell(i, 10, nb[1]); ws.cell(i, 11, nb[2])
    ws.cell(i, 12, f'=J{i}/$O$4'); ws.cell(i, 13, f'=K{i}/$O$4')
    ws.cell(i, 14, f'=ROUND(L{i}*$H$4,0)'); ws.cell(i, 15, f'=ROUND(M{i}*$H$4,0)')
    real = cal.get(f'ACERTO {k}')
    ws.cell(i, 16, real['valores'][-1] if real else None)
    for j in range(2, 17):
        if j != 9: ws.cell(i, j).border = borda; ws.cell(i, j).alignment = centro
    for j in (5, 6, 12, 13): ws.cell(i, j).number_format = '0.000%'
ws['B14'] = f'Valores reais de ACERTO de cada concurso (contra todos os concursos anteriores):'; ws['B14'].font = Font(bold=True, color=ROXO)
cabecalho(ws, 15, ['', 'Concurso'] + [f'Acerto {k}' for k in range(6)])
nomes_ac = [f'ACERTO {k}' for k in range(6)]
for j, n in enumerate(E['cal']['concursos']):
    r = 16 + j; ws.cell(r, 2, n)
    for k, nm in enumerate(nomes_ac): ws.cell(r, 3 + k, cal[nm]['valores'][j] if nm in cal else None)

# ---------- Filtros ----------
ws = wb.create_sheet('Filtros')
ws['A1'] = f'Filtros do quina 2026.clg · cobertura nos últimos {N} concursos'; ws['A1'].font = tit
cabecalho(ws, 3, ['Filtro', 'Tipo', 'Mín atual', 'Máx atual', 'Cobertura atual', 'Mín sugerido', 'Máx sugerido', 'Cobertura sugerida', f'Valor no {ult}'], [34, 10, 11, 11, 13, 13, 13, 14, 13])
tipos = {'grp': 'Grupo', 'ult': 'Último', 'ac': 'Acerto', 'csn': 'CSN', 'soma': 'Soma', 'seq': 'Sequência', 'amp': 'Amplitude'}
for i, c in enumerate(E['cal']['filtros'], 4):
    vals = [c['nome'], tipos.get(c['kind'], c['kind']), c['min'], c['max'], c['cobertura'], c['sugerida'][0], c['sugerida'][1], c['coberturaSugerida'], c['valores'][-1]]
    for j, v in enumerate(vals, 1):
        x = ws.cell(i, j, v); x.border = borda
        if j > 1: x.alignment = centro
        if j in (5, 8): x.number_format = '0.0%'
        if c['kind'] == 'csn' and j in (3, 4, 6, 7, 9): x.number_format = '#,##0'
last = 3 + len(E['cal']['filtros'])
ws.conditional_formatting.add(f'E4:E{last}', ColorScaleRule(start_type='num', start_value=0.5, start_color='F8696B', mid_type='num', mid_value=0.85, mid_color='FFEB84', end_type='num', end_value=1, end_color='63BE7B'))
ws.freeze_panes = 'B4'

# ---------- Backtest ----------
ws = wb.create_sheet('Backtest')
ws['A1'] = 'Backtest concurso a concurso'; ws['A1'].font = tit
cabecalho(ws, 3, ['Concurso', 'Data', 'Dezenas', 'Reprovados (atual)', 'Quais filtros reprovaram (atual)', 'Reprovados (sugerido)', 'Quais (sugerido)'], [10, 12, 22, 12, 70, 12, 50])
for i, (la, ls) in enumerate(zip(bt_a['linhas'], bt_s['linhas']), 4):
    r = R[la['concurso'] - 1]
    vals = [la['concurso'], r['data'], ' '.join(f'{d:02d}' for d in r['dezenas']), la['falhas'], ', '.join(la['reprovadoEm']), ls['falhas'], ', '.join(ls['reprovadoEm'])]
    for j, v in enumerate(vals, 1):
        x = ws.cell(i, j, v)
        if j in (1, 2, 3, 4, 6): x.alignment = centro
    if la['falhas'] == 0: ws.cell(i, 4).fill = PatternFill('solid', fgColor='C6EFCE')
    if ls['falhas'] == 0: ws.cell(i, 6).fill = PatternFill('solid', fgColor='C6EFCE')
ws.freeze_panes = 'A4'

# ---------- Resultados ----------
ws = wb.create_sheet('Resultados')
cabecalho(ws, 1, ['Concurso', 'Data', 'D1', 'D2', 'D3', 'D4', 'D5'], [10, 12] + [6] * 5)
for i, r in enumerate(R, 2):
    ws.cell(i, 1, r['concurso']); ws.cell(i, 2, r['data'])
    for j, d in enumerate(r['dezenas'], 3): ws.cell(i, j, d)
ws.freeze_panes = 'A2'

# ---------- Frequência ----------
ws = wb.create_sheet('Dezenas')
ws['A1'] = f'Dezenas · situação para o concurso {prox}'; ws['A1'].font = tit
cabecalho(ws, 3, ['Dezena', 'Vezes (total)', 'Últimos 10', 'Últimos 60', 'Últimos 100', 'Atraso'], [9, 13, 12, 12, 12, 9])
for d in range(1, 81):
    i = 3 + d
    tot = sum(d in r['dezenas'] for r in R)
    f = lambda n: sum(d in r['dezenas'] for r in R[-n:])
    at = next((len(R) - 1 - j for j in range(len(R) - 1, -1, -1) if d in R[j]['dezenas']), len(R))
    for j, v in enumerate([d, tot, f(10), f(60), f(100), at], 1):
        x = ws.cell(i, j, v); x.alignment = centro; x.border = borda
ws.conditional_formatting.add('F4:F63', ColorScaleRule(start_type='min', start_color='FFFFFF', end_type='max', end_color='F4B183'))

wb.save(saida)
print('ok', saida)
