# Genera las imágenes de public/navidad (guirnalda y luces de las teles).
# Correr: python3 scripts/navidad/guirnalda.py  (usa Playwright + Pillow)
import base64, io, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright

aca = pathlib.Path(__file__).resolve().parent
sale = aca.parent.parent / 'public' / 'navidad'
sale.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pag = b.new_page()
    pag.goto((aca / 'guirnalda.html').as_uri())
    for forma in ('acostada', 'parada'):
        for capa in ('base', 0, 1, 2):
            d = pag.evaluate('([f, c]) => window.dibujar(f, c)', [forma, capa])
            im = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1])))
            nombre = f'{forma}.webp' if capa == 'base' else f'{forma}-luces-{capa + 1}.webp'
            im.save(sale / nombre, quality=86, method=6)
            print(nombre, im.size, (sale / nombre).stat().st_size // 1024, 'KB')
    # El saludo, en la letra Snell Roundhand de la Mac, recortado al ras.
    d = pag.evaluate("window.dibujar('saludo')")
    im = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1])))
    im.crop(im.getbbox()).save(sale / 'felices-fiestas.webp', quality=90, method=6)
    b.close()
