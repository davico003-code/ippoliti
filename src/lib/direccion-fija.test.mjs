import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

// tokko.ts importa con alias (@/…) y no se puede cargar acá: se prueba la función
// tal como está escrita, sin los tipos.
const src = fs.readFileSync(new URL('./tokko.ts', import.meta.url), 'utf8')
const cuerpo = src.match(/export function generatePropertySlug\(property: TokkoProperty\): string \{([\s\S]*?)\n\}/)[1]
const slug = new Function('property', cuerpo)

test('manda la dirección fija de HILO aunque cambie el título', () => {
  assert.equal(slug({ id: 12, public_slug: '12-casa-en-funes', publication_title: 'Otro título' }), '12-casa-en-funes')
})

test('una dirección de otro id no se usa', () => {
  assert.equal(slug({ id: 12, public_slug: '99-casa', publication_title: 'Casa en Roldán' }), '12-casa-en-roldan')
})

test('sin dirección fija sale del título', () => {
  assert.equal(slug({ id: 7, publication_title: 'Dúplex · Unidad 1, 80 m²' }), '7-duplex-unidad-1-80-m')
})

test('la dirección fija no se pierde al sanear ni al armar las tarjetas', () => {
  assert.match(src, /p\.public_slug \? \{ public_slug: p\.public_slug \}/)
  assert.match(fs.readFileSync(new URL('./projections.ts', import.meta.url), 'utf8'), /p\.public_slug \? \{ public_slug: p\.public_slug \}/)
})
