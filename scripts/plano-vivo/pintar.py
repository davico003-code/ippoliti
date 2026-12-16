"""
Pinta un plano de agrimensor (blanco y negro, con cotas y tramas) con la misma
estética que los planos verdes de Vida. Nada se dibuja a mano: lotes, calles,
lagos y edificios salen de las líneas del PDF; solo cambian los colores.
"""
import os, subprocess
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont

BGR = lambda h: tuple(int(h[i:i+2], 16) for i in (5, 3, 1))
FONDO, VERDE, CALLE, LOTE, AGUA = map(BGR, ('#FFFFFF', '#CFE3C4', '#DADBD7', '#B7D698', '#A9CFD8'))
BORDE, DETALLE, NUMERO = BGR('#FFFFFF'), BGR('#7E9A86'), (47, 74, 51)
LETRA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/fonts/poppins-600-latin.woff2')

# verdes / agua: un punto (pt del PDF) adentro de cada espacio común que el plano encierra con líneas.
# calle: ancho en pt; lo que es más ancho que eso, entre lotes, es espacio verde.
# comun: rectángulo (pt) de un espacio común que el plano no cierra con líneas.
# solo_calle: todo lo que no es lote se pinta como circulación (el plano no separa el verde).
# tramas: el PDF ya trae verde y calle pintados con trama; se respetan.
# detalle(color, ancho): líneas que se dejan a la vista (club house, canchas, rotondas).
BARRIOS = {
    'san-sebastian': dict(calle=11, letra=5.2, tramas=True),
    'haras-de-funes': dict(calle=66, letra=30, solo_calle=True),
    'vida-barrio-cerrado': dict(calle=52, letra=26, solo_calle=True),
    'aguadas': dict(calle=16, letra=7.6, verdes=[(240, 610), (300, 560)], comun=[(207, 520, 258, 705), (207, 700, 270, 738)], agua=[(272, 663)], detalle=lambda c, w: 45 < max(c) < 48),
    'la-finca-1': dict(calle=11, letra=5.6, verdes=[(560, 480), (430, 520)], agua=[(520, 400)], detalle=lambda c, w: max(c) < 60),
}


def pintar(slug, lotes, svg, segmentos, cfg, ancho):
    b = BARRIOS[slug]
    x0, y0, x1, y1 = cfg['recorte']
    N = 6000; E = N / (x1 - x0); H = round((y1 - y0) * E)
    px = lambda p: np.round((np.asarray(p) - (x0, y0)) * E).astype(np.int32)
    pol = {n: np.round(np.array(p) * N / 1000).astype(np.int32) for n, p in lotes.items()}
    L = np.zeros((H, N), np.uint8)
    cv2.fillPoly(L, list(pol.values()), 255)
    for p in pol.values(): cv2.polylines(L, [p], True, 255, 5)

    def disco(d, red=4):  # a menor escala: los radios son grandes
        k = max(3, round(d * E / red)) | 1
        return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    chico = lambda m: cv2.resize(m, None, fx=.25, fy=.25, interpolation=cv2.INTER_NEAREST)
    grande = lambda m: (cv2.GaussianBlur(cv2.resize(m, (N, H), interpolation=cv2.INTER_LINEAR), (0, 0), 4) > 127).astype(np.uint8) * 255

    # Espacios que el propio plano encierra
    lin = np.zeros((H, N), np.uint8)
    for p in segmentos(svg, lambda c, w: max(c) < 90): cv2.polylines(lin, [px(p)], False, 255, 3)
    def region(puntos):
        m = np.zeros((H, N), np.uint8)
        for q in puntos or []:
            g = np.zeros((H + 2, N + 2), np.uint8)
            cv2.floodFill((lin > 0).astype(np.uint8), g, tuple(int(v) for v in px(q)), 1, flags=4 | cv2.FLOODFILL_MASK_ONLY | (255 << 8))
            cs = cv2.findContours(g[1:-1, 1:-1], cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]
            cv2.drawContours(m, cs, -1, 255, -1)
        return m
    verdes, agua = region(b.get('verdes')), region(b.get('agua'))
    for a0, b0, a1, b1 in b.get('comun', []): cv2.rectangle(verdes, *[tuple(int(v) for v in px(q)) for q in ((a0, b0), (a1, b1))], 255, -1)
    gris = np.zeros_like(L)
    if b.get('tramas'):
        dpi = E * 72
        subprocess.run(['pdftoppm', '-r', f'{dpi:.3f}', '-x', str(round(x0*E)), '-y', str(round(y0*E)), '-W', str(N), '-H', str(H), '-singlefile', '-png', cfg['pdf'], f"{cfg['tmp']}/trama"], capture_output=True)
        c = cv2.imread(f"{cfg['tmp']}/trama.png").astype(int)
        es = lambda m: (cv2.GaussianBlur(m.astype(np.uint8) * 255, (0, 0), 1.1 * E) > 60).astype(np.uint8) * 255
        verdes = es((c[:, :, 1] - c[:, :, 2] > 100) & (c[:, :, 1] - c[:, :, 0] > 100))
        gris = es((np.ptp(c, 2) < 12) & (c[:, :, 0] > 190) & (c[:, :, 0] < 235))

    base = chico(cv2.bitwise_or(L, verdes))
    M = round(b['calle'] * 4 * E / 4)
    base = cv2.copyMakeBorder(base, M, M, M, M, cv2.BORDER_CONSTANT, value=0)
    cerrado = cv2.morphologyEx(base, cv2.MORPH_CLOSE, disco(b['calle'] * 1.9))
    cs = cv2.findContours(cerrado, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]
    barrio = cv2.drawContours(np.zeros_like(cerrado), [c for c in cs if cv2.contourArea(c) > .02 * cerrado.size], -1, 255, -1)
    libre = cv2.bitwise_and(barrio, cv2.bitwise_not(base))
    verde = cv2.morphologyEx(libre, cv2.MORPH_OPEN, disco(b['calle'] * 2.1))
    if b.get('solo_calle'): verde[:] = 0
    calle = cv2.bitwise_and(libre, cv2.bitwise_not(verde))
    barrio = cv2.dilate(barrio, disco(b['calle'] * .5))
    q = lambda m: grande(m[M:-M, M:-M])
    barrio, calle = q(barrio), q(calle)

    im = np.full((H, N, 3), FONDO, np.uint8)
    im[barrio > 0] = VERDE; im[verdes > 0] = VERDE
    im[calle > 0] = CALLE; im[gris > 0] = CALLE
    im[agua > 0] = AGUA
    if b.get('detalle'):
        capa = im.copy()
        for p in segmentos(svg, b['detalle']): cv2.polylines(capa, [px(p)], False, DETALLE, max(2, round(.35 * E)), cv2.LINE_AA)
        dentro = (barrio > 0) & (L == 0)
        im[dentro] = capa[dentro]
    g = max(3, round(b['letra'] * .13 * E))
    for p in pol.values(): cv2.fillPoly(im, [p], LOTE, cv2.LINE_AA)
    for p in pol.values(): cv2.polylines(im, [p], True, BORDE, g, cv2.LINE_AA)

    # Recorte parejo alrededor del barrio
    X, Y, W, A = cv2.boundingRect(cv2.bitwise_or(barrio, L)); m = round(.025 * max(W, A))
    xa, ya, xb, yb = max(0, X - m), max(0, Y - m), min(N, X + W + m), min(H, Y + A + m)
    im = im[ya:yb, xa:xb]; pol = {n: p - (xa, ya) for n, p in pol.items()}
    if cfg.get('girar'):  # el PDF está acostado: los textos se leen girándolo
        a = im.shape[1]; im = np.rot90(im).copy(); pol = {n: np.stack([p[:, 1], a - 1 - p[:, 0]], 1) for n, p in pol.items()}
    e = ancho / im.shape[1]
    im = cv2.resize(im, None, fx=e, fy=e, interpolation=cv2.INTER_AREA if e < 1 else cv2.INTER_CUBIC)

    # Números: en el punto más holgado de cada lote
    pil = Image.fromarray(im[:, :, ::-1]); d = ImageDraw.Draw(pil); f = ImageFont.truetype(LETRA, round(b['letra'] * E * e))
    for n, p in pol.items():
        p = p * e; o = p.min(0) - 2; t = np.ceil(p.max(0) - o + 3).astype(int)
        r = cv2.fillPoly(np.zeros((t[1], t[0]), np.uint8), [np.round(p - o).astype(np.int32)], 255)
        dist = cv2.distanceTransform(r, cv2.DIST_L2, 5); ys, xs = np.where(dist > dist.max() * .93)
        d.text((xs.mean() + o[0], ys.mean() + o[1]), n, font=f, fill=NUMERO, anchor='mm')
    k = 1000 * e / ancho
    return np.array(pil)[:, :, ::-1], {n: [[round(float(x) * k, 1), round(float(y) * k, 1)] for x, y in p] for n, p in pol.items()}, round(1000 * im.shape[0] / im.shape[1], 1)
