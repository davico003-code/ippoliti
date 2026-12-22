# Recorta a Papá Noel (ilustración sobre fondo magenta) y le suma la estela.
# Correr: python3 scripts/navidad/papa_noel.py <ilustracion.png>
import pathlib, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float) / 255
k = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
alfa = 1 - np.clip((k - .16) / .72, 0, 1)
fondo = np.array([1., 0., 1.])
rgb = np.clip((a - (1 - alfa[..., None]) * fondo) / np.maximum(alfa[..., None], .02), 0, 1)
# Lo que quede de magenta en los bordes baja al nivel del verde.
borde = alfa < .995
sobra = np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1], 0, 1) * borde
rgb[..., 2] -= sobra
im = Image.fromarray((np.dstack([rgb, alfa]) * 255).round().astype('uint8'), 'RGBA')
im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
im = im.resize((1000, round(1000 * im.height / im.width)), Image.LANCZOS)

COLA = 300
random.seed(12)
lienzo = Image.new('RGBA', (1000 + COLA, im.height + 20), (255, 236, 190, 0))
luz = Image.new('L', lienzo.size, 0)
d = ImageDraw.Draw(luz)
for _ in range(120):
    t = random.random() ** 1.5
    x, y = COLA + 40 - t * (COLA + 20), im.height * .8 + random.gauss(0, 14 + 34 * t) + 10 * t
    r, v = random.uniform(1, 4.2) * (1 - t * .5), int(255 * (1 - t) ** .7)
    d.ellipse((x - r, y - r, x + r, y + r), fill=v)
halo = luz.filter(ImageFilter.GaussianBlur(5)).point(lambda v: min(255, v * 2))
lienzo.putalpha(Image.fromarray(np.maximum(np.asarray(luz), np.asarray(halo))))
lienzo.alpha_composite(im, (COLA, 10))
sale = pathlib.Path(__file__).resolve().parents[2] / 'public/navidad/papa-noel.webp'
lienzo.save(sale, quality=86, method=6)
print(lienzo.size, sale.stat().st_size // 1024, 'KB')
