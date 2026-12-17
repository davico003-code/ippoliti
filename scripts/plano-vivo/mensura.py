#!/usr/bin/env python3
"""Medidas de cada lote desde la mensura (DXF): lados, contorno y zona interior.

  dwg2dxf mensura.dwg -o mensura.dxf
  python3 scripts/plano-vivo/mensura.py vida-lagoon mensura.dxf

Escribe privado/mensura-<slug>.json. Esa carpeta NO va al repositorio (es
público): la mensura completa no se publica, la web solo recibe los lotes en venta.
"""
import json, math, sys
from pathlib import Path

slug, origen = sys.argv[1:3]
raw = open(origen, encoding='latin-1').read().split('\n')
ents, cur = [], None
for i in range(0, len(raw) - 1, 2):
    c, v = raw[i].strip(), raw[i + 1].strip()
    if c == '0':
        cur = (v, []); ents.append(cur)
    elif cur:
        cur[1].append((c, v))

val = lambda e, k: next((v for c, v in e[1] if c == k), None)
capa = lambda e: val(e, '8')


def poligonos(nombre):
    """[(vértices, curvatura de cada lado)]"""
    out, i = [], 0
    while i < len(ents):
        e = ents[i]; i += 1
        if capa(e) != nombre: continue
        pts, cur = [], []
        if e[0] == 'LWPOLYLINE':
            for c, v in e[1]:
                if c == '10': pts.append([float(v), 0.0]); cur.append(0.0)
                elif c == '20' and pts: pts[-1][1] = float(v)
                elif c == '42' and cur: cur[-1] = float(v)
        elif e[0] == 'POLYLINE':
            while ents[i][0] == 'VERTEX':
                pts.append([float(val(ents[i], '10')), float(val(ents[i], '20'))])
                cur.append(float(val(ents[i], '42') or 0)); i += 1
        else: continue
        out.append((pts, cur))
    return out


def lado(a, b, curva):
    """Puntos del lado (sin el último) y su largo real, también si es curvo."""
    c = math.dist(a, b)
    if abs(curva) < 1e-3 or c < 1e-6: return [tuple(a)], c
    t = 4 * math.atan(curva); r = c / (2 * math.sin(abs(t) / 2)); s = 1 if curva > 0 else -1
    h = r * math.cos(abs(t) / 2); ux, uy = (b[0] - a[0]) / c, (b[1] - a[1]) / c
    cx, cy = (a[0] + b[0]) / 2 - uy * h * s, (a[1] + b[1]) / 2 + ux * h * s
    a0 = math.atan2(a[1] - cy, a[0] - cx); n = max(2, math.ceil(abs(t) / 0.09))
    return [(cx + r * math.cos(a0 + t * k / n), cy + r * math.sin(a0 + t * k / n)) for k in range(n)], r * abs(t)


def area(p): return sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2


def dentro(q, p):
    r = False
    for i in range(len(p)):
        (a, b), (c, d) = p[i - 1], p[i]
        if (b > q[1]) != (d > q[1]) and q[0] < (c - a) * (q[1] - b) / (d - b) + a: r = not r
    return r


def a_recta(p, a, b): return abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / math.dist(a, b)


def abrir(pts, cur):
    lados = [(pts[i], pts[(i + 1) % len(pts)], cur[i]) for i in range(len(pts))]
    return [l for l in lados if math.dist(l[0], l[1]) > 0.05]


# Cada zona interior: sus lados (puntos y largo) y el contorno que forman.
interiores = []
for p in poligonos('PARTES_PRIVATIVAS'):
    ls = [lado(*l) for l in abrir(*p)]
    interiores.append((ls, [q for pts, _ in ls for q in pts]))
unidades = []
for p, cur in poligonos('UNIDADES'):
    ls = abrir(p, cur)
    unidades.append((ls, [q for l in ls for q in lado(*l)[0]]))
ox = min(q[0] for _, c in unidades for q in c); oy = min(q[1] for _, c in unidades for q in c)
cotas = []
for e in ents:
    if capa(e) != 'MEDIDAS' or e[0] != 'TEXT': continue
    try: cotas.append((float(val(e, '10')), float(val(e, '20')), float(val(e, '1').replace(',', '.'))))
    except ValueError: pass


def medida(pts, b, largo, suyas):
    """La que está escrita en el plano al lado de la línea; el trazo puede diferir unos cm."""
    medio = pts[len(pts) // 2] if len(pts) > 1 else ((pts[0][0] + b[0]) / 2, (pts[0][1] + b[1]) / 2)
    escritas = [c[2] for c in suyas if math.dist(c[:2], medio) < 5 and abs(c[2] - largo) <= 0.1]
    return round(min(escritas, key=lambda m: abs(m - largo), default=largo), 2)


red = lambda q: [round(q[0] - ox, 2), round(q[1] - oy, 2)]

out = {}
for e in ents:
    if capa(e) != 'ID_COMERCIAL' or e[0] != 'TEXT': continue
    t = (float(val(e, '10')), float(val(e, '20')))
    u = [x for x in unidades if dentro(t, x[1])]
    num = val(e, '1').lstrip('U')
    assert len(u) == 1 and num not in out, num
    ls, contorno = u[0]
    inte = [(l, q) for l, q in interiores if dentro((sum(x for x, _ in q) / len(q), sum(y for _, y in q) / len(q)), contorno)]
    assert len(inte) == 1, num
    suyas = [c for c in cotas if dentro(c, contorno)]
    lados = []
    for a, b, c in ls:
        pts, largo = lado(a, b, c)
        lados.append({'p': [red(q) for q in pts], 'm': medida(pts, b, largo, suyas), 'r': round(min(a_recta(q, a, b) for q in inte[0][1]), 1)})
    zona = inte[0][0]
    if area(contorno) > 0: giro = 1
    else: giro = -1
    out[num] = {'m2': round(abs(area(contorno)), 2), 'giro': giro, 'lados': lados, 
                'interior': [{'p': [red(q) for q in pts], 'm': medida(pts, zona[(i + 1) % len(zona)][0][0], m, suyas)}
                             for i, (pts, m) in enumerate(zona)]}

destino = Path(__file__).resolve().parents[2] / 'privado' / f'mensura-{slug}.json'
destino.parent.mkdir(exist_ok=True)
destino.write_text(json.dumps(out, separators=(',', ':')))
print(len(out), 'lotes →', destino, destino.stat().st_size // 1024, 'KB')
