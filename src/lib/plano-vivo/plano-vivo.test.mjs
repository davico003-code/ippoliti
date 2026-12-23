// Correr: npx tsx --test src/lib/plano-vivo/plano-vivo.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { lotesEnTexto, lotesDePublicacion } from './lotes.ts'
import { destinoPlanoVivo } from './buscar.ts'
import { agrupar, ubicarCarteles } from './carteles.ts'
import { dibujoDe } from './medidas.ts'
import { recorridoHasta } from './recorrido.ts'

test('lee el lote de los títulos y direcciones reales', () => {
  assert.deepEqual(lotesEnTexto('Jose Hernandez 1200 - Vida Lagoon Lote 626'), ['626'])
  assert.deepEqual(lotesEnTexto('Lote nro 396 en venta en Vida Crystal Lagoon, Funes'), ['396'])
  assert.deepEqual(lotesEnTexto('Funes - Vida Lagoon - Lote 678 y 679'), ['678', '679'])
  assert.deepEqual(lotesEnTexto('Lote 261 de 605 m² en venta en Vida Lagoon'), ['261'])
  assert.deepEqual(lotesEnTexto('Lote en venta de 500 m² en Funes Lakes, Funes · Isla B, lote 19'), ['B-19'])
  assert.deepEqual(lotesEnTexto('Lote 43 - Isla D - Funes Lakes'), ['D-43'])
})

test('una superficie no es un número de lote', () => {
  assert.deepEqual(lotesEnTexto('Lote 800 m² en Aguadas'), [])
  assert.deepEqual(lotesEnTexto('Lote 1.020 m² en Vida'), [])
  assert.deepEqual(lotesEnTexto('Lote de 648 m² en Vida Lagoon'), [])
  for (const s of ['Lote 605 mts2 en Vida', 'Lote 600 metros', 'Lote 600 mts', 'Lotes 600 y 650 m²', 'Lotes 600 a 800 m2', 'Lote 20x40', 'Lote 20 x 40', 'Lote 605 m2'])
    assert.deepEqual(lotesEnTexto(s), [], s)
})

test('varios lotes en un aviso: todos o ninguno', () => {
  const tres = ['910', '911', '912']
  for (const s of ['Lotes 910 al 912', 'Lotes 910, 911 y 912 en Vida', 'Lotes 910/911/912']) assert.deepEqual(lotesEnTexto(s), tres, s)
  assert.deepEqual(lotesEnTexto('Lotes 678-679'), ['678', '679'])
  assert.deepEqual(lotesEnTexto('Lotes 910 al 912 y 920'), [])
  assert.deepEqual(lotesEnTexto('Lote 626 - 3 dormitorios'), ['626'])
  assert.deepEqual(lotesEnTexto('Lote 261, 605 m² en Vida Lagoon'), ['261'])
})

test('si el lote no existe en el loteo, queda sin ubicar', () => {
  assert.deepEqual(lotesDePublicacion(1, ['Lote 9999'], () => false), [])
  assert.deepEqual(lotesDePublicacion(1, [null, 'Lote 12 en Vida'], (l) => l === '12'), ['12'])
})

test('los lotes fijados a mano existen en el plano de su barrio', async () => {
  const datos = async (s) => JSON.parse(await readFile(new URL(`./datos/${s}.json`, import.meta.url), 'utf8')).lotes
  const fijos = {
    'san-sebastian': [900000319, 8072935, 8424243], aguadas: [900000696, 900000634], 'la-finca-1': [900000562],
    'haras-de-funes': [900000673, 8064974], 'vida-lagoon': [900000449, 900000408], 'vida-club-de-campo': [900000662],
    'funes-lakes': [8103576, 8103412],
  }
  for (const [slug, ids] of Object.entries(fijos)) {
    const lotes = await datos(slug)
    for (const id of ids) assert.ok(lotesDePublicacion(id, [], (l) => l in lotes).length, `${slug} ${id}`)
  }
  // Loteos completos: ningún número salteado.
  for (const [slug, n] of [['vida-barrio-cerrado', 294], ['aguadas', 234], ['la-finca-1', 444], ['haras-de-funes', 166], ['san-sebastian', 587]]) {
    const lotes = await datos(slug)
    for (let i = 1; i <= n; i++) assert.ok(lotes[i]?.length >= 3, `${slug} ${i}`)
  }
})

test('cada barrio con plano se abre por su nombre', () => {
  const va = (q) => destinoPlanoVivo(new URLSearchParams({ q }))
  for (const [q, s] of [['San Sebastián', 'san-sebastian'], ['Aguadas', 'aguadas'], ['Haras de Funes', 'haras-de-funes'], ['La Finca 1', 'la-finca-1'], ['Vida Jardín', 'vida-jardin'], ['Vida Green', 'vida-green'], ['Vida Barrio Cerrado', 'vida-barrio-cerrado']])
    assert.equal(va(q), `/barrios-privados/${s}/disponibles`, q)
  for (const q of ['Vida', 'La Finca', 'La Finca 2', 'Funes']) assert.equal(va(q), null, q)
})

const item = (id, lote, x, y, monto) => ({
  id, esLote: true, lotes: [lote], nombre: `Lote ${lote}`, titulo: '', superficie: '600 m²', m2: 600 + id,
  precio: `USD ${monto}`, monto, moneda: 'USD', foto: null, href: '', contornos: [], centro: [x, y],
})

test('los pegados se juntan en un cartel y se separan al acercar', () => {
  const tres = [item(1, '910', 100, 100, 78000), item(2, '911', 110, 95, 78000), item(3, '912', 120, 90, 78000)]
  const lejos = agrupar(tres, 1, 30)
  assert.equal(lejos.length, 1)
  assert.equal(lejos[0].nombre, 'Lotes 910 al 912')
  assert.equal(lejos[0].precio, 'USD 78.000 c/u')
  assert.equal(agrupar(tres, 5, 30).length, 3)
})

test('los carteles no se pisan ni se salen', () => {
  const zona = { x: 0, y: 0, w: 375, h: 500 }
  const pedidos = [[40, 200], [60, 215], [120, 190], [150, 220], [190, 260], [340, 190], [350, 270], [20, 300]]
    .map(([x, y], i) => ({ clave: String(i), x, y, w: 92, h: 40 }))
  const d = ubicarCarteles(pedidos, zona, [])
  const cajas = pedidos.map((p) => ({ x: p.x + d[p.clave].dx - 46, y: p.y + d[p.clave].dy - 20, w: 92, h: 40 }))
  for (const c of cajas) assert.ok(c.x >= -1 && c.y >= -1 && c.x + c.w <= 376 && c.y + c.h <= 501)
  for (let i = 0; i < cajas.length; i++)
    for (let j = i + 1; j < cajas.length; j++) {
      const [a, b] = [cajas[i], cajas[j]]
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${i} pisa ${j}`)
    }
})

test('qué búsquedas abren el plano', () => {
  const d = (q) => destinoPlanoVivo(new URLSearchParams(q))
  assert.equal(d('q=Vida+Lagoon'), '/barrios-privados/vida-lagoon/disponibles')
  assert.equal(d('q=vida%20club%20de%20campo&operacion=venta'), '/barrios-privados/vida-club-de-campo/disponibles')
  assert.equal(d('q=Funes Lakes, Funes&utm_source=ig'), '/barrios-privados/funes-lakes/disponibles?utm_source=ig')
  for (const q of ['', 'q=Vida', 'q=Funes', 'q=Vida Lagoon&vista=lista', 'q=Vida Lagoon&operacion=alquiler', 'q=Vida Lagoon&tipo=casa', 'q=Vida Lagoon&precio_max=100000'])
    assert.equal(d(q), null, q)
})

// Dos lotes pegados de 10 × 30, con la calle al sur (retiro de 4 m).
const loteDePrueba = (x) => ({
  m2: 300, giro: 1,
  lados: [{ p: [[x, 0]], m: 10, r: 4 }, { p: [[x + 10, 0]], m: 30, r: 2 }, { p: [[x + 10, 30]], m: 10, r: 2 }, { p: [[x, 30]], m: 30, r: 2 }],
  interior: [{ p: [[x + 2, 4]], m: 6 }, { p: [[x + 8, 4]], m: 24 }, { p: [[x + 8, 28]], m: 6 }, { p: [[x + 2, 28]], m: 24 }],
})

test('el dibujo dice medidas, rumbo y retiros', () => {
  const d = dibujoDe(['1'], 300, { 1: loteDePrueba(0) })
  assert.equal(d.frente, 10)
  assert.equal(d.fondo, 30)
  assert.equal(d.rumbo, 'sur')
  assert.equal(d.esquina, false)
  assert.deepEqual(d.retiros, { frente: 4, resto: 2 })
  const f = d.unidades[0].lados.find((l) => l.frente)
  assert.deepEqual(f.medio, [5, 30])
  assert.equal(f.normal[1], 1)
})

test('las medidas de la zona interior, también si viene dibujada al revés', () => {
  const l = loteDePrueba(0), alReves = loteDePrueba(0)
  alReves.interior = [{ p: [[2, 4]], m: 24 }, { p: [[2, 28]], m: 6 }, { p: [[8, 28]], m: 24 }, { p: [[8, 4]], m: 6 }]
  for (const x of [l, alReves]) {
    const i = dibujoDe(['1'], 300, { 1: x }).unidades[0].ladosInterior
    assert.deepEqual(i.map((c) => c.metros).sort((a, b) => a - b), [6, 6, 24, 24])
    const abajo = i.find((c) => c.normal[1] === 1)
    assert.equal(abajo.metros, 6)
    assert.deepEqual(abajo.medio, [5, 26])
    assert.deepEqual(i.find((c) => c.normal[0] === 1).medio, [8, 14])
  }
})

test('con la calle al norte, el frente queda arriba como en el plano', () => {
  const l = loteDePrueba(0)
  l.lados[0].r = 2; l.lados[2].r = 4
  const d = dibujoDe(['1'], 300, { 1: l })
  assert.equal(d.rumbo, 'norte')
  assert.deepEqual(d.unidades[0].lados.find((x) => x.frente).medio, [5, 0])
})

test('el lote se inclina lo mismo que el plano, y el rumbo también', () => {
  const l = loteDePrueba(0)
  l.lados[0].r = 2; l.lados[3].r = 4 // calle al oeste
  assert.equal(dibujoDe(['1'], 300, { 1: l }).rumbo, 'oeste')
  const d = dibujoDe(['1'], 300, { 1: l }, 30)
  assert.equal(d.rumbo, 'suroeste')
  const [nx, ny] = d.unidades[0].lados.find((x) => x.frente).normal
  assert.ok(nx < 0 && ny > 0)
})

test('dos lotes pegados: la línea del medio no lleva medida', () => {
  const d = dibujoDe(['1', '2'], 300, { 1: loteDePrueba(0), 2: loteDePrueba(10) })
  assert.equal(d.ancho, 20)
  assert.deepEqual(d.unidades.map((u) => u.lados.filter((l) => l.compartido).length), [1, 1])
})

test('si algo no cierra no se muestran medidas', () => {
  const m = { 1: loteDePrueba(0) }
  assert.equal(dibujoDe(['1'], 308, m), null) // la superficie publicada es de otro lote
  assert.equal(dibujoDe(['9'], 300, m), null)
  assert.equal(dibujoDe([], 300, m), null)
  assert.equal(dibujoDe(['1'], null, m), null)
  assert.equal(dibujoDe(['1'], 300, null), null)
  const sinCalle = loteDePrueba(0); sinCalle.lados[0].r = 2
  assert.equal(dibujoDe(['1'], 300, { 1: sinCalle }), null)
})

// ── Recorrido desde el ingreso ──────────────────────────────────────────
const leer = async (f) => JSON.parse(await readFile(new URL(f, import.meta.url), 'utf8'))
const centroDe = (c) => [0, 1].map((i) => c.reduce((s, p) => s + p[i], 0) / c.length)

test('en los diez barrios los lotes tienen camino por las calles', async () => {
  // Metros hasta el lote más lejano: si cambia la red o la escala, salta.
  const tope = { aguadas: 1100, 'funes-lakes': 2100, 'haras-de-funes': 1000, 'la-finca-1': 1400, 'san-sebastian': 1400, 'vida-barrio-cerrado': 1300, 'vida-club-de-campo': 2300, 'vida-green': 1300, 'vida-jardin': 1700, 'vida-lagoon': 2300 }
  for (const [slug, max] of Object.entries(tope)) {
    const red = await leer(`./calles/${slug}.json`)
    const { lotes } = await leer(`./datos/${slug}.json`)
    const sin = []
    for (const [n, c] of Object.entries(lotes)) {
      const r = recorridoHasta(red, centroDe(c), [c], null)
      if (!r) { sin.push(n); continue }
      assert.deepEqual(r.puntos[0], red.nodos[red.ingreso], `${slug} ${n}`)
      assert.ok(r.puntos.length > 1 && r.metros >= 0 && r.metros < max, `${slug} ${n}: ${r.metros} m`)
      // Nunca menos tiempo del que lleva a 20 km/h (los metros van redondeados a 10).
      assert.ok(r.enAuto >= (r.metros - 5) / (20_000 / 60), `${slug} ${n}`)
    }
    // Los que dan a una calle que el plano no dibuja van sin recorrido: tienen que ser un puñado.
    assert.ok(sin.length <= Object.keys(lotes).length * 0.05, `${slug} sin recorrido: ${sin.join(', ')}`)
  }
})

test('el 912 queda más lejos del ingreso que el 911 y el 910', async () => {
  const red = await leer('./calles/vida-lagoon.json')
  const { lotes } = await leer('./datos/vida-lagoon.json')
  const m = (n) => recorridoHasta(red, centroDe(lotes[n]), [lotes[n]], null).metros
  assert.ok(m('912') > m('911') && m('911') > m('910'))
})

test('un aviso de dos lotes pegados también tiene recorrido', async () => {
  const red = await leer('./calles/vida-lagoon.json')
  const { lotes } = await leer('./datos/vida-lagoon.json')
  const [a, b] = [lotes['678'], lotes['679']]
  const medio = [0, 1].map((i) => (centroDe(a)[i] + centroDe(b)[i]) / 2)
  const r = recorridoHasta(red, medio, [a, b], [1, 0])
  assert.ok(r && Math.abs(r.metros - 790) < 40, JSON.stringify(r?.metros))
})
