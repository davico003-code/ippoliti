#!/usr/bin/env python3
"""
Red de calles de un barrio para dibujar el recorrido desde el ingreso.

Los ejes salen del PDF (la línea punteada del centro de cada calle), en las
mismas coordenadas que los lotes: milésimas del ancho del plano. Escribe
src/lib/plano-vivo/calles/<slug>.json = { metros, ingreso, laguna, nodos, tramos }.

`metros` = metros por unidad, medido contra la mensura con los centros de 1.043
lotes (diferencia mediana 1,4 m).

Uso: python3 scripts/plano-vivo/calles.py vida-lagoon   (pdftocairo, opencv)
"""
import json, math, os, re, subprocess, sys
import generar as g

BARRIOS = {
    # frente_laguna: caja (x0, y0, x1, y1) de las calles que dan al predio de la laguna.
    'vida-lagoon': dict(metros=1.45, ingreso=(891.5, 761.8), frente_laguna=(85, 455, 386, 630)),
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

def main(slug):
    cfg = BARRIOS[slug]; x0, y0, x1, _ = g.BARRIOS[slug]['recorte']; k = (x1 - x0) / 1000
    svg = subprocess.run(['pdftocairo', '-svg', f'{g.ix.FUENTE}/{slug}/plano.pdf', '-'], capture_output=True, text=True, check=True).stdout
    ejes = []
    for a in re.findall(r'<path([^>]*)/>', svg):
        if 'stroke-dasharray' not in a: continue
        limpio = '<path' + re.sub(r' stroke-dasharray="[^"]*"', '', a) + '/>'
        ejes += [simplificar([((x-x0)/k, (y-y0)/k) for x, y in p]) for p in g.segmentos(limpio, lambda c, w: True)]

    fx0, fy0, fx1, fy1 = cfg['frente_laguna']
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

    r = lambda p: [round(p[0], 1), round(p[1], 1)]
    sale = {'metros': cfg['metros'], 'ingreso': nodo(cfg['ingreso']), 'laguna': sorted(laguna),
            'nodos': [r(p) for p in nodos], 'tramos': [[a, b, [r(q) for q in p]] for a, b, p in tramos]}
    destino = f'{g.REPO}/src/lib/plano-vivo/calles/{slug}.json'; os.makedirs(os.path.dirname(destino), exist_ok=True)
    json.dump(sale, open(destino, 'w'), separators=(',', ':'))
    print(slug, len(ejes), 'calles', len(nodos), 'nodos', len(tramos), 'tramos', len(laguna), 'de laguna')

if __name__ == '__main__':
    for s in sys.argv[1:]: main(s)
