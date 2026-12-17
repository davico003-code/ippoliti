import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Mensura } from './medidas'

// La mensura completa vive fuera del repositorio (que es público) y nunca se
// sirve entera: de acá sale solo el dibujo de los lotes publicados.
const leidas = new Map<string, Promise<Mensura | null>>()

export function getMensura(slug: string): Promise<Mensura | null> {
  if (slug !== 'vida-lagoon') return Promise.resolve(null)
  let m = leidas.get(slug)
  if (!m) {
    m = readFile(path.join(process.cwd(), 'privado', 'mensura-vida-lagoon.json'), 'utf8')
      .then((t) => JSON.parse(t) as Mensura)
      .catch(() => { console.warn('[plano-vivo] sin mensura: los lotes van sin medidas'); return null })
    leidas.set(slug, m)
  }
  return m
}
