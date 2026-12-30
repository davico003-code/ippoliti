// Correr: node --test src/lib/tasador/cuanto-falta.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cuantoFalta, rangoEnPalabras } from './cuanto-falta.ts'

const mia = { valor: 200_000, desde: 155_000, hasta: 250_000 }

test('falta: la diferencia y la banda, dada vuelta', () => {
  const f = cuantoFalta(455_000, mia)
  assert.deepEqual(f, { caso: 'falta', monto: 255_000, min: 205_000, max: 300_000 })
  assert.match(rangoEnPalabras(f), /^Entre USD 205\.000 y USD 300\.000/)
})
test('falta poco: vendiéndola bien le alcanza, nunca un número negativo', () => {
  const f = cuantoFalta(230_000, mia)
  assert.deepEqual(f, { caso: 'falta', monto: 30_000, min: 0, max: 75_000 })
  assert.match(rangoEnPalabras(f), /puede alcanzarte o faltarte hasta USD 75\.000/)
})
test('alcanza justo', () => {
  const f = cuantoFalta(200_000, mia)
  assert.deepEqual(f, { caso: 'alcanza', monto: 0, min: 0, max: 50_000, faltaria: 45_000 })
  assert.match(rangoEnPalabras(f), /quedarte hasta USD 50\.000 o faltarte hasta USD 45\.000/)
})
test('le sobra: cuánto le queda', () => {
  const f = cuantoFalta(60_000, mia)
  assert.deepEqual(f, { caso: 'alcanza', monto: 140_000, min: 95_000, max: 190_000, faltaria: 0 })
  assert.match(rangoEnPalabras(f), /^Entre USD 95\.000 y USD 190\.000/)
})
