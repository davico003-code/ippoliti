# Pasa el video de Papá Noel (fondo magenta) a láminas de cuadros transparentes.
# Correr: python3 scripts/navidad/papa_noel_saluda.py <video.mp4> [corte de abajo, 0-1] [duración en segundos] [segundo inicial]
# El de 2026 (foto real, sube haciendo fuerza): video de Seedance 2.6 Flash, corte .905, 10.6 s desde 0.9.
import json, pathlib, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

FPS, ALTO, COLS, FILAS = 10, 380, 5, 5
video, corte = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else .765
fin = ['-t', sys.argv[3]] if len(sys.argv) > 3 else []
inicio = ['-ss', sys.argv[4]] if len(sys.argv) > 4 else []
raiz = pathlib.Path(__file__).resolve().parents[2]

def recortar(p):
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255
    a = a[: int(a.shape[0] * corte)]
    fondo = np.median(a[:40, :40].reshape(-1, 3), axis=0)
    k = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    # El fondo del video tiene textura y viñeta: de .23 para arriba es todo fondo (el personaje no pasa de ~.07).
    alfa = 1 - np.clip((k - .07) / .16, 0, 1)
    rgb = np.clip((a - (1 - alfa[..., None]) * fondo) / np.maximum(alfa[..., None], .02), 0, 1)
    sobra = np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1], 0, 1) * (alfa < .995)
    rgb[..., 2] -= sobra
    return Image.fromarray((np.dstack([rgb, alfa]) * 255).round().astype('uint8'))

with tempfile.TemporaryDirectory() as t:
    subprocess.run(['ffmpeg', '-v', 'error', *inicio, '-i', video, *fin, '-vf', f'fps={FPS}', f'{t}/%03d.png'], check=True)
    with ThreadPoolExecutor(6) as e:
        cuadros = list(e.map(recortar, sorted(pathlib.Path(t).glob('*.png'))))
# Un mismo recorte para todos: el que contiene al personaje en cualquier cuadro.
cajas = np.array([c.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox() for c in cuadros])
x0, y0 = cajas[:, :2].min(0) - 4; x1 = cajas[:, 2].max() + 4; y1 = cuadros[0].height
x0, y0, x1 = max(0, int(x0)), max(0, int(y0)), min(cuadros[0].width, int(x1))
ancho = round(ALTO * (x1 - x0) / (y1 - y0))
cuadros = [c.crop((x0, y0, x1, y1)).resize((ancho, ALTO), Image.LANCZOS) for c in cuadros]
sale = raiz / 'public/navidad'
# OJO: cada animación nueva lleva un NOMBRE nuevo (cambiar NOMBRE). Las teles tienen la página
# vieja abierta por horas y vuelven a pedir las imágenes: si se pisa un archivo, dibujan
# pedazos sueltos (pasó el 23-dic-2026). Los archivos viejos NO se borran hasta enero.
NOMBRE = 'noel-foto'
for v in sale.glob(f'{NOMBRE}-*.webp'): v.unlink()
n, laminas = COLS * FILAS, []
for i in range(0, len(cuadros), n):
    lam = Image.new('RGBA', (COLS * ancho, FILAS * ALTO))
    for k, c in enumerate(cuadros[i:i + n]): lam.paste(c, (k % COLS * ancho, k // COLS * ALTO))
    f = sale / f'{NOMBRE}-{i // n + 1}.webp'
    lam.save(f, quality=62, method=4); laminas.append(f'/navidad/{f.name}')
    print(f.name, lam.size, f.stat().st_size // 1024, 'KB')
datos = dict(ancho=ancho, alto=ALTO, columnas=COLS, porLamina=n, cuadros=len(cuadros), fps=FPS, laminas=laminas)
(raiz / 'src/app/(kiosk)/tv/papa-noel-cuadros.ts').write_text(
    '// Generado por scripts/navidad/papa_noel_saluda.py: no editar a mano.\nexport const SALUDO = ' + json.dumps(datos) + '\n')
print(datos)
