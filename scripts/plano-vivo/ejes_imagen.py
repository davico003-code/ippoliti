"""Ejes de calle de los planos pintados por pintar.py: ahí la calle es un gris
parejo, así que su centro se saca adelgazando esa mancha hasta una línea."""
import json, math
import cv2, numpy as np

E = 1.5  # px por unidad

def _afinar(m):
    """Zhang-Suen."""
    m = np.pad(m.astype(np.uint8), 1); hubo = True
    while hubo:
        hubo = False
        for paso in (0, 1):
            P = [np.roll(m, d, (0, 1)) for d in ((1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1))]
            B = sum(P); A = sum(((P[i] == 0) & (P[(i+1) % 8] == 1)).astype(np.uint8) for i in range(8))
            c = (P[0]*P[2]*P[4] == 0) & (P[2]*P[4]*P[6] == 0) if paso == 0 else (P[0]*P[2]*P[6] == 0) & (P[0]*P[4]*P[6] == 0)
            q = (m == 1) & (B >= 2) & (B <= 6) & (A == 1) & c
            if q.any(): m[q] = 0; hubo = True
    return m[1:-1, 1:-1]

def ejes(imagen, datos, espuela=14):
    im = cv2.imread(imagen); alto = round(1000 * im.shape[0] / im.shape[1])
    im = cv2.resize(im, (round(1000*E), round(alto*E)), interpolation=cv2.INTER_AREA).astype(int)
    gris = (im.max(2) - im.min(2) < 12) & (im.max(2) > 170) & (im.max(2) < 236)
    lotes = np.zeros(gris.shape, np.uint8)
    for p in json.load(open(datos))['lotes'].values(): cv2.fillPoly(lotes, [np.round(np.array(p)*E).astype(np.int32)], 1)
    m = (gris & (lotes == 0)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); m[lotes == 1] = 0
    n, et, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    m = (et == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)          # la red es una sola
    n, et, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)  # canteros y rayas adentro de la calle
    for i in range(1, n):
        if st[i, 4] < 260 * E * E and not lotes[et == i].any(): m[et == i] = 1
    s = _afinar(m)
    pts = set(zip(*np.nonzero(s)[::-1])); vec = lambda p: [(p[0]+dx, p[1]+dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (dx or dy) and (p[0]+dx, p[1]+dy) in pts]
    nudos = {p for p in pts if len(vec(p)) != 2}
    grupo = {}
    for p in nudos:                                                      # los nudos pegados son uno
        if p in grupo: continue
        pila, g = [p], len(set(grupo.values()))
        while pila:
            q = pila.pop()
            if q in grupo: continue
            grupo[q] = g; pila += [v for v in vec(q) if v in nudos]
    centro = {g: tuple(np.mean([p for p in grupo if grupo[p] == g], 0)) for g in set(grupo.values())}
    tramos, vistos = [], set()
    for p in nudos:
        for v in vec(p):
            if v in nudos or v in vistos: continue
            c, ant = [p, v], p; vistos.add(v)
            while c[-1] not in nudos:
                sig = [w for w in vec(c[-1]) if w != c[-2] and w not in c[-3:]]
                sig = [w for w in sig if w in nudos] or sig
                if not sig: break
                c.append(sig[0]); vistos.add(sig[0])
            if c[-1] in nudos: tramos.append((grupo[p], grupo[c[-1]], [centro[grupo[p]], *c[1:-1], centro[grupo[c[-1]]]]))
    grado = {}
    for a, b, _ in tramos:
        for x in (a, b): grado[x] = grado.get(x, 0) + 1
    largo = lambda t: sum(math.dist(p, q) for p, q in zip(t, t[1:])) / E
    tramos = [t for t in tramos if t[0] != t[1] and not (min(grado[t[0]], grado[t[1]]) == 1 and largo(t[2]) < espuela)]
    return [[(x/E, y/E) for x, y in t[2]] for t in tramos], alto
