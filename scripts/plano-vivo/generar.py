#!/usr/bin/env python3
"""
Plano vivo de un barrio: imagen grande + contorno de CADA lote.

Las líneas del loteo se leen del PDF (vectores), no de la imagen: se dibujan
solas, sin árboles ni textos, y cada lote es la región cerrada que rodea a su
número. La posición de los números sale de Hilo (src/lib/barrios/lotes-planos.json,
repo si-crm), con la misma geometría de scripts/planos-barrio/indexar.py.

Escribe  public/planos-vivos/<slug>.webp (y <slug>-chico.webp)
         src/lib/plano-vivo/datos/<slug>.json = { w, h, lotes: { "626": [[x,y],…] } }
con coordenadas en milésimas del ANCHO de la imagen (misma escala en x e y).

Uso: python3 scripts/plano-vivo/generar.py [slug…]   (pdftoppm, pdftocairo, magick, opencv)
"""
import importlib.util, json, math, os, re, subprocess, sys, tempfile
import cv2, numpy as np

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HILO = os.environ.get('HILO_REPO', os.path.expanduser('~/si-crm'))
spec = importlib.util.spec_from_file_location('indexar', f'{HILO}/scripts/planos-barrio/indexar.py')
ix = importlib.util.module_from_spec(spec); spec.loader.exec_module(ix)
LOTES = json.load(open(f'{HILO}/src/lib/barrios/lotes-planos.json'))

# recorte en puntos del PDF (x0, y0, x1, y1): sin marco, título ni logos.
# linea(color, ancho) = True si ese trazo es un borde de lote.
blanco = lambda c: min(c) > 99
BARRIOS = {
    'vida-lagoon': dict(recorte=(28, 43, 672, 581), linea=lambda c, w: blanco(c) and 0.5 < w < 0.6, area=(30, 900), limpiar=(60, 60)),
    'vida-club-de-campo': dict(recorte=(28, 37, 340, 516), linea=lambda c, w: blanco(c) and 0.2 < w < 0.4, area=(8, 400), limpiar=(120, 200)),
    'funes-lakes': dict(recorte=(16, 26, 1186, 814), linea=lambda c, w: max(c) < 75, area=(60, 4000)),
}
ANCHO, ANCHO_CHICO = 4000, 1600


def segmentos(svg, es_linea):
    """Polilíneas (en pt) de los trazos que son borde de lote."""
    for m in re.finditer(r'<path([^>]*)/>', svg):
        a = m.group(1)
        c = re.search(r' stroke="rgb\(([\d.]+)%, ([\d.]+)%, ([\d.]+)%\)"', a)
        if not c or 'stroke-dasharray' in a:
            continue
        w = float(re.search(r'stroke-width="([\d.]+)"', a).group(1))
        if not es_linea(tuple(map(float, c.groups())), w):
            continue
        t = re.search(r'transform="matrix\(([^)]*)\)"', a)
        M = [float(v) for v in re.split(r'[ ,]+', t.group(1))] if t else [1, 0, 0, 1, 0, 0]
        tr = lambda p: (M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5])
        actual, inicio = [], None
        for op, nums in re.findall(r'([MLCZ])([^MLCZ]*)', re.search(r' d="([^"]*)"', a).group(1)):
            v = [float(x) for x in nums.split()]
            if op == 'M':
                if len(actual) > 1: yield actual
                inicio = (v[0], v[1]); actual = [tr(inicio)]; cur = inicio
            elif op == 'L':
                cur = (v[0], v[1]); actual.append(tr(cur))
            elif op == 'C':
                p0, p1, p2, p3 = cur, v[0:2], v[2:4], v[4:6]
                for i in range(1, 9):
                    s = i / 8
                    actual.append(tr(tuple((1-s)**3*p0[k] + 3*(1-s)**2*s*p1[k] + 3*(1-s)*s*s*p2[k] + s**3*p3[k] for k in (0, 1))))
                cur = tuple(p3)
            elif op == 'Z':
                actual.append(tr(inicio)); cur = inicio
        if len(actual) > 1: yield actual


def centros_en_pt(slug, tmp):
    """Deshace la geometría de indexar.py: normalizado → puntos del PDF."""
    cfg = ix.BARRIOS[slug]
    base = f'{tmp}/{slug}-ix'
    ix.sh('pdftoppm', '-r', str(cfg['dpi']), '-singlefile', '-png', f'{ix.FUENTE}/{slug}/plano.pdf', base)
    W, H, ox, oy = ix.trim_box(base + '.png')
    if cfg['recorte']:
        fx, fy, fw, fh = cfg['recorte']
        ox, oy, W, H = ox + round(fx*W), oy + round(fy*H), round(fw*W), round(fh*H)
    w2, h2, x2, y2 = ix.trim_box(base + '.png', f'{W}x{H}+{ox}+{oy}')
    ox, oy, W, H = ox + x2, oy + y2, w2, h2
    s = min(1.0, ix.LADO_MAX / max(W, H))
    FW, FH, k = round(W*s) + 2*ix.BORDE, round(H*s) + 2*ix.BORDE, 72 / cfg['dpi']
    f = lambda nx, ny: (((nx*FW - ix.BORDE)/s + ox)*k, ((ny*FH - ix.BORDE)/s + oy)*k)
    return {n: f(*p) for n, p in LOTES[slug].items()}, f


def completar_islas(pdf, centros):
    """Funes Lakes: indexar.py deja afuera los números que quedan a igual
    distancia de dos islas (puntas). Acá van a la isla donde ESE número falta y
    tienen pegado al anterior o al siguiente."""
    sueltos = [(int(t), c) for t, c, _ in ix.palabras(pdf, 72) if re.fullmatch(r'\d{1,3}', t)
               and not any(math.dist(c, p) < 4 for p in centros.values())]
    hubo = True
    while hubo:
        hubo = False
        for n, c in list(sueltos):
            cand = {i for i in 'ABCDEFGHI' if f'{i}-{n}' not in centros
                    and any(math.dist(c, centros.get(f'{i}-{m}', (1e6, 0))) < 32 for m in (n-1, n+1))}
            if len(cand) == 1:
                centros[f'{cand.pop()}-{n}'] = c; sueltos.remove((n, c)); hubo = True
    print('sin isla:', sueltos, file=sys.stderr)


def procesar(slug, tmp, verificar):
    cfg = BARRIOS[slug]
    pdf = f'{ix.FUENTE}/{slug}/plano.pdf'
    x0, y0, x1, y1 = cfg['recorte']
    centros, a_pt = centros_en_pt(slug, tmp)
    if ix.BARRIOS[slug]['modo'] == 'isla':
        completar_islas(pdf, centros)
    ix.sh('pdftocairo', '-svg', pdf, f'{tmp}/{slug}.svg')
    E = 6000 / (x1 - x0)  # px por punto de la máscara
    mask = np.zeros((round((y1-y0)*E), 6000), np.uint8)
    for pl in segmentos(open(f'{tmp}/{slug}.svg').read(), cfg['linea']):
        cv2.polylines(mask, [np.round((np.array(pl) - (x0, y0))*E).astype(np.int32)], False, 255, max(2, round(cfg.get('grosor', .3)*E)))
    n, etiquetas, st, _ = cv2.connectedComponentsWithStats((mask == 0).astype(np.uint8), connectivity=4)
    lotes, malos, usados = {}, [], {}
    esc = 1000 / (x1 - x0)
    for num, (cx, cy) in centros.items():
        px, py = round((cx-x0)*E), round((cy-y0)*E)
        # el centro puede caer justo sobre una línea: probar alrededor
        et = 0
        for d in (0, 3, 6, 10):
            for dx, dy in ((0, 0), (d, 0), (-d, 0), (0, d), (0, -d)):
                q = (py+dy, px+dx)
                if 0 <= q[0] < mask.shape[0] and 0 <= q[1] < 6000 and etiquetas[q] and mask[q] == 0:
                    et = etiquetas[q]; break
            if et: break
        a = st[et, cv2.CC_STAT_AREA]/E/E if et else 0
        if not et or not (cfg['area'][0] < a < cfg['area'][1]):
            malos.append((num, round(a))); continue
        usados.setdefault(et, []).append(num)
        bx, by, bw, bh = st[et, :4]
        rec = np.pad((etiquetas[by:by+bh, bx:bx+bw] == et).astype(np.uint8), 4)
        rec = cv2.dilate(rec, np.ones((3, 3), np.uint8), iterations=max(1, round(.12*E)))
        c = max(cv2.findContours(rec, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0], key=cv2.contourArea)
        c = cv2.approxPolyDP(c, .28*E, True)[:, 0, :]
        lotes[num] = [[round((p[0]-4+bx)/E*esc, 1), round((p[1]-4+by)/E*esc, 1)] for p in c.tolist()]
    dobles = {tuple(v) for v in usados.values() if len(v) > 1}
    for grupo in dobles:  # dos números en la misma región = línea que falta: afuera
        for num in grupo: lotes.pop(num, None)
    print(f'{slug}: {len(lotes)}/{len(centros)} con contorno · fuera de medida {malos[:8]} · compartidos {list(dobles)[:6]}', file=sys.stderr)

    dpi = ANCHO / (x1-x0) * 72
    ix.sh('pdftoppm', '-r', f'{dpi:.3f}', '-singlefile', '-png', '-x', str(round(x0*dpi/72)), '-y', str(round(y0*dpi/72)),
          '-W', str(ANCHO), '-H', str(round((y1-y0)*dpi/72)), pdf, f'{tmp}/{slug}')
    if cfg.get('limpiar'):  # restos de la rosa de los vientos en la esquina (px de la imagen final)
        im = cv2.imread(f'{tmp}/{slug}.png'); w, h = cfg['limpiar']
        im[:h, :w] = 255
        cv2.imwrite(f'{tmp}/{slug}.png', im)
    if verificar:
        im = cv2.imread(f'{tmp}/{slug}.png')
        for num, p in lotes.items():
            cv2.polylines(im, [np.round(np.array(p)*ANCHO/1000).astype(np.int32)], True, (0, 60, 255), 3)
        cv2.imwrite(f'{verificar}/ver-{slug}.jpg', im)
    out = f'{REPO}/public/planos-vivos'; os.makedirs(out, exist_ok=True)
    ix.sh('magick', f'{tmp}/{slug}.png', '-strip', '-quality', '74', f'{out}/{slug}.webp')
    ix.sh('magick', f'{tmp}/{slug}.png', '-resize', f'{ANCHO_CHICO}x', '-strip', '-quality', '74', f'{out}/{slug}-chico.webp')
    datos = f'{REPO}/src/lib/plano-vivo/datos'; os.makedirs(datos, exist_ok=True)
    json.dump(dict(w=1000, h=round((y1-y0)*esc, 1), lotes=lotes), open(f'{datos}/{slug}.json', 'w'), separators=(',', ':'))
    return a_pt, esc, (x0, y0)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        for slug in sys.argv[1:] or BARRIOS:
            procesar(slug, tmp, os.environ.get('VERIFICAR'))
