#!/usr/bin/env python3
"""
Red de calles de un barrio para dibujar el recorrido desde el ingreso.

Los ejes salen del PDF (la línea punteada del centro de cada calle), de la
imagen en los planos pintados por pintar.py (`imagen`, ver ejes_imagen.py) o,
en Funes Lakes, de un trazado a mano controlado sobre el plano. Siempre en las
mismas coordenadas que los lotes: milésimas del ancho del plano. Escribe
src/lib/plano-vivo/calles/<slug>.json = { metros, ingreso, laguna, nodos, tramos }.

`metros` = metros por unidad, medido contra la mensura con los centros de 1.043
lotes (diferencia mediana 1,4 m). En los demás barrios sale de la superficie
publicada de los lotes contra el área de su contorno. Menos firme en Vida Club
de Campo (un solo lote), Aguadas y La Finca 1 (se tomaron lotes de unos 800 m²).

`ingreso`: el portal dibujado en el plano o la barrera de OpenStreetMap.

Uso: python3 scripts/plano-vivo/calles.py vida-lagoon   (pdftocairo, opencv)
"""
import json, math, os, re, subprocess, sys
import ejes_imagen
import generar as g

BARRIOS = {
    # frente_laguna: caja (x0, y0, x1, y1) de las calles que dan al predio de la laguna.
    'vida-lagoon': dict(metros=1.45, ingreso=(891.5, 761.8), frente_laguna=(85, 455, 386, 630)),
    # La otra línea punteada es el alambrado o una rotonda del parque: `fuera`.
    'vida-club-de-campo': dict(metros=1.14, ingreso=(682, 206), fuera=('0.9 0.45',)),
    'vida-jardin': dict(metros=1.72, ingreso=(914, 69), fuera=('1.414 1.414 0.071 1.414',)),
    'vida-green': dict(metros=.855, ingreso=(772, 392), fuera=('3.463 2.308 0.011 2.308',)),
    # San Sebastián: calles/san-sebastian.json se movió junto con el plano nuevo; no regenerar desde el PDF viejo.
    # La calle de abajo, por donde se entra, quedó fuera del plano.
    'haras-de-funes': dict(metros=.803, ingreso=(945, 386), imagen=True, extra=[[(929, 352), (931, 380), (945, 386)]]),
    # `sin`: la franja gris que baja en diagonal es un paso verde, no una calle
    # (en OpenStreetMap las calles 3 a 6 no se cruzan ahí). La 3 sí sale al ingreso.
    'vida-barrio-cerrado': dict(metros=.82, ingreso=(647, 51), imagen=True,
        sin=[(485, 100), (505, 153), (548, 263), (589, 374), (626, 477)], extra=[[(608, 68), (656, 62)],
            # La calle 7 bordea el barrio por afuera del plano; trazado de OpenStreetMap.
            [(395, 600), (492, 598), (607, 502), (862, 291)], [(604, 490), (607, 502)]]),
    'aguadas': dict(metros=.857, ingreso=(38, 183), imagen=True, extra=[[(82, 50), (82, 332)], [(38, 183), (102, 183)]]),
    'la-finca-1': dict(metros=.787, ingreso=(651, 52), imagen=True, extra=[
        [(651, 52), (644, 90)], [(588, 97), (636, 112)], [(626, 303), (617, 343)], [(632, 292), (664, 320)], [(640, 342), (664, 322)]]),
    'funes-lakes': dict(metros=.872, ingreso=(20, 430), extra=[
        [(20, 430), (59, 428)],
        [(11, 130), (11, 40), (22, 23), (952, 22), (966, 100), (975, 180), (976, 648), (967, 658), (22, 658), (11, 648), (11, 487), (20, 475), (50, 468), (62, 455), (59, 428), (47, 382), (12, 348), (11, 130)],
        [(11, 130), (226, 73)], [(110, 104), (169, 338)], [(145, 345), (195, 333)], [(217, 76), (275, 312)], [(250, 320), (302, 307)],
        [(382, 22), (396, 87)], [(312, 109), (455, 72)], [(337, 103), (382, 285)], [(358, 292), (408, 280)], [(442, 76), (488, 261)], [(464, 268), (514, 255)],
        [(608, 22), (621, 85)], [(538, 107), (681, 70)], [(562, 101), (594, 234)], [(570, 241), (620, 228)], [(669, 73), (700, 208)], [(676, 215), (726, 201)],
        [(961, 60), (763, 107)], [(789, 101), (803, 165)], [(779, 171), (825, 159)],
        [(11, 592), (245, 535)], [(112, 567), (102, 519)], [(77, 526), (127, 512)], [(219, 541), (204, 478)], [(179, 485), (229, 470)],
        [(413, 658), (388, 554)], [(320, 571), (470, 534)], [(338, 566), (310, 450)], [(284, 457), (334, 443)], [(444, 540), (416, 423)], [(391, 431), (441, 416)],
        [(639, 658), (613, 553)], [(545, 570), (695, 532)], [(563, 565), (522, 398)], [(498, 406), (547, 391)], [(670, 538), (629, 371)], [(604, 378), (654, 365)],
        [(976, 516), (770, 568)], [(789, 563), (735, 345)], [(710, 352), (760, 338)], [(895, 536), (842, 318)], [(817, 325), (867, 311)]]),
}
JUNTA = 3.0

def simplificar(p, tol=.25):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; L = math.dist(a, b) or 1e-9
    d = [abs((b[0]-a[0])*(a[1]-q[1]) - (a[0]-q[0])*(b[1]-a[1])) / L if L > 1e-6 else math.dist(a, q) for q in p]
    i = max(range(len(p)), key=d.__getitem__)
    return [a, b] if d[i] < tol else simplificar(p[:i+1], tol)[:-1] + simplificar(p[i:], tol)

def sobre(q, a, b):
    vx, vy = b[0]-a[0], b[1]-a[1]; L = vx*vx + vy*vy
    t = max(0, min(1, ((q[0]-a[0])*vx + (q[1]-a[1])*vy) / L)) if L else 0
    return t, (a[0]+vx*t, a[1]+vy*t)

def cruce(a, b, c, d):
    r, s = (b[0]-a[0], b[1]-a[1]), (d[0]-c[0], d[1]-c[1]); den = r[0]*s[1] - r[1]*s[0]
    if abs(den) < 1e-9: return None
    t = ((c[0]-a[0])*s[1] - (c[1]-a[1])*s[0]) / den; u = ((c[0]-a[0])*r[1] - (c[1]-a[1])*r[0]) / den
    return t if 0 <= t <= 1 and 0 <= u <= 1 else None

def unir(tramos):
    """Pega los pedacitos que se siguen (el adelgazado deja nudos en las diagonales)."""
    tramos = [list(t) for t in tramos]
    while True:
        puntas = {}
        for i, t in enumerate(tramos):
            for e in (0, -1): puntas.setdefault((round(t[e][0], 1), round(t[e][1], 1)), []).append((i, e))
        par = next((v for v in puntas.values() if len(v) == 2 and v[0][0] != v[1][0]), None)
        if not par: return tramos
        (i, ei), (j, ej) = par
        a = tramos[i] if ei == -1 else tramos[i][::-1]; b = tramos[j] if ej == 0 else tramos[j][::-1]
        tramos = [t for k, t in enumerate(tramos) if k not in (i, j)] + [a + b[1:]]

def sobra(t, linea):
    if not linea or math.dist(t[0], t[-1]) < 20: return False
    return all(min(math.dist(q, sobre(q, a, b)[1]) for a, b in zip(linea, linea[1:])) < 5 for q in t)

def ejes_del_pdf(slug, cfg):
    x0, y0, x1, _ = g.BARRIOS[slug]['recorte']; k = (x1 - x0) / 1000
    svg = subprocess.run(['pdftocairo', '-svg', f'{g.ix.FUENTE}/{slug}/plano.pdf', '-'], capture_output=True, text=True, check=True).stdout
    ejes = []
    for a in re.findall(r'<path([^>]*)/>', svg):
        punteado = re.search(r'stroke-dasharray="([^"]*)"', a)
        if not punteado or punteado.group(1) in cfg.get('fuera', ()): continue
        limpio = '<path' + re.sub(r' stroke-dasharray="[^"]*"', '', a) + '/>'
        ejes += [simplificar([((x-x0)/k, (y-y0)/k) for x, y in p]) for p in g.segmentos(limpio, lambda c, w: True)]

    return ejes

def main(slug):
    cfg = BARRIOS[slug]
    if cfg.get('imagen'):
        base = f'{g.REPO}/public/planos-vivos/{slug}.webp', f'{g.REPO}/src/lib/plano-vivo/datos/{slug}.json'
        ejes = [simplificar(t, 1.1) for t in unir([t for t in ejes_imagen.ejes(*base)[0] if not sobra(t, cfg.get('sin'))])]
    elif slug == 'funes-lakes': ejes = []
    else: ejes = ejes_del_pdf(slug, cfg)
    # Lo agregado a mano se engancha a la calle más cercana.
    def enganchar(p):
        cerca = min((sobre(p, a, b)[1] for e in base_ejes for a, b in zip(e, e[1:])), key=lambda q: math.dist(p, q), default=p)
        return cerca if math.dist(p, cerca) < 12 else tuple(p)
    base_ejes = list(ejes)
    ejes += [[enganchar(e[0]), *map(tuple, e[1:-1]), enganchar(e[-1])] for e in cfg.get('extra', ())]

    fx0, fy0, fx1, fy1 = cfg.get('frente_laguna', (0, 0, -1, -1))
    enfrente = lambda p: fx0 <= p[0] <= fx1 and fy0 <= p[1] <= fy1
    nodos, tramos, laguna = [], [], set()
    def nodo(p):
        for i, q in enumerate(nodos):
            if math.dist(p, q) < JUNTA: return i
        nodos.append(p); return len(nodos) - 1

    for i, e in enumerate(ejes):
        cortes = {(0, 0.0), (len(e)-2, 1.0)}
        for s in range(len(e)-1):
            for j, o in enumerate(ejes):
                if i == j: continue
                for r in range(len(o)-1):
                    t = cruce(e[s], e[s+1], o[r], o[r+1])
                    if t is not None: cortes.add((s, t))
                for q in (o[0], o[-1]):
                    t, c = sobre(q, e[s], e[s+1])
                    if math.dist(q, c) < JUNTA: cortes.add((s, t))
            # Sobre el predio de la laguna, un punto de llegada cada ~20 m.
            if 'frente_laguna' not in cfg: continue
            n = max(1, round(math.dist(e[s], e[s+1]) / 14))
            for m in range(n+1):
                t = m / n; p = (e[s][0]+(e[s+1][0]-e[s][0])*t, e[s][1]+(e[s+1][1]-e[s][1])*t)
                if enfrente(p): cortes.add((s, t))
        orden = sorted(cortes); en = lambda c: tuple(e[c[0]][d] + (e[c[0]+1][d]-e[c[0]][d])*c[1] for d in (0, 1))
        for a, b in zip(orden, orden[1:]):
            pa, pb = en(a), en(b); na, nb = nodo(pa), nodo(pb)
            for p, n in ((pa, na), (pb, nb)):
                if enfrente(p): laguna.add(n)
            if na != nb: tramos.append([na, nb, [nodos[na], *e[a[0]+1:b[0]+1], nodos[nb]]])

    ingreso = min(range(len(nodos)), key=lambda i: math.dist(nodos[i], cfg['ingreso']))
    assert math.dist(nodos[ingreso], cfg['ingreso']) < 14, f'{slug}: el ingreso no toca ninguna calle'
    # Solo lo que se puede alcanzar desde el ingreso.
    llega, antes = {ingreso}, 0
    while len(llega) != antes:
        antes = len(llega)
        for a, b, _ in tramos:
            if a in llega or b in llega: llega |= {a, b}
    suelto = [t for t in tramos if t[0] not in llega]
    if suelto: print(slug, 'sueltos:', [[round(v) for v in nodos[t[0]]] for t in suelto], file=sys.stderr)
    tramos = [t for t in tramos if t[0] in llega]

    r = lambda p: [round(p[0], 1), round(p[1], 1)]
    sale = {'metros': cfg['metros'], 'ingreso': ingreso, 'laguna': sorted(laguna),
            'nodos': [r(p) for p in nodos], 'tramos': [[a, b, [r(q) for q in p]] for a, b, p in tramos]}
    destino = f'{g.REPO}/src/lib/plano-vivo/calles/{slug}.json'; os.makedirs(os.path.dirname(destino), exist_ok=True)
    json.dump(sale, open(destino, 'w'), separators=(',', ':'))
    print(slug, len(ejes), 'calles', len(nodos), 'nodos', len(tramos), 'tramos', len(laguna), 'de laguna')

if __name__ == '__main__':
    for s in sys.argv[1:]: main(s)
