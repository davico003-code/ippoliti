// Qué fotos y planos tiene cada barrio en public/barrios/, en un archivo.
//
// La ficha del barrio se rearma sola cuando cambia el stock y en el servidor de
// Vercel la carpeta public/ no está: leerla ahí daba "sin fotos". Se corre a mano
// al sumar o sacar un archivo de un barrio y se commitea el resultado:
//   node scripts/barrios-assets.mjs
// (src/lib/barrios/assets.test.mjs avisa si quedó viejo.)

import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const SALIDA = 'src/data/barrios-assets.json'
const SUELTOS = ['og.jpg', 'plano.pdf', 'plano-loteo.pdf', 'plano-preview.webp']

export function leerAssets(raiz = 'public/barrios') {
  const out = {}
  for (const slug of fs.readdirSync(raiz).sort()) {
    if (!fs.statSync(path.join(raiz, slug)).isDirectory()) continue
    out[slug] = fs.readdirSync(path.join(raiz, slug)).filter((f) => /^\d{2}\.webp$/.test(f) || SUELTOS.includes(f)).sort()
  }
  return out
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.writeFileSync(SALIDA, `${JSON.stringify(leerAssets(), null, 2)}\n`)
  console.log(`OK ${SALIDA}`)
}
