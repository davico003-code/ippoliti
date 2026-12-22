import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { leerAssets, SALIDA } from '../../../scripts/barrios-assets.mjs'

test('la lista de fotos y planos coincide con public/barrios (si falla: node scripts/barrios-assets.mjs)', () => {
  assert.deepEqual(JSON.parse(fs.readFileSync(SALIDA, 'utf8')), leerAssets())
})
