// Qué lote del plano es cada publicación. Sale del propio aviso ("Lote 626",
// "Lote 678 y 679", "Isla B, lote 19"): así lo nuevo aparece solo en el plano.
// Certeza o nada: si el número no existe en el loteo, queda sin ubicar.

/** (id de la web → lotes) Avisos que no escriben el número pero tienen el lote marcado en Hilo. */
const MARCADOS_EN_HILO: Record<number, string[]> = {
  900000449: ['135'], // Vida Lagoon, casa 4 dorm.
  900000408: ['435'], // Vida Lagoon, 875 m²
  900000662: ['145'], // Vida Club de Campo, casa 3 dorm.
  // Los números están solo en la descripción, que el listado no trae.
  8103576: ['C-19', 'C-20'],
  8103412: ['G-12', 'G-13'],
}

// "Lote 800 m²", "Lote 605 mts2", "Lote 20x40", "Lote 1.020": es una medida, no un número.
const ES_MEDIDA = /^\s*(?:m(?:ts?|etros?)?\s*[2²]?(?![a-z0-9])|has?\b|hectareas?|x\s*\d|[.,]\d|\d)/
const NUM = '(?:lotes?\\s*)?u?-?\\d{1,4}'
const EN_SINGULAR = new RegExp(`\\blote\\s*(?:nro\\.?|n[°º.]?|numero)?\\s*(${NUM}(?:\\s*(?:y|e|/)\\s*${NUM})?)`)
const EN_PLURAL = new RegExp(`\\blotes\\s*(?:nros?\\.?|n[°º.]?|numeros?)?\\s*(${NUM}(?:\\s*(?:y|e|/|,|-|al?)\\s*${NUM})*)`)

/** Claves de lote nombradas en un texto ("626", "678"+"679", "B-19"). Lista o rango que no se entiende entero → []. */
export function lotesEnTexto(texto: string): string[] {
  const t = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const isla = /\bisla\s*([a-i])\b/.exec(t)?.[1]?.toUpperCase()
  const m = EN_PLURAL.exec(t) ?? EN_SINGULAR.exec(t)
  if (!m || ES_MEDIDA.test(t.slice(m.index + m[0].length))) return []
  let nums = (m[1].match(/\d+/g) ?? []).map(Number)
  if (/\d\s*(?:al?|-)\s*\d/.test(m[1])) {
    // Solo el rango simple ("910 al 912"); mezclado con una lista no se adivina.
    const [desde, hasta] = nums
    if (nums.length !== 2 || hasta <= desde || hasta - desde > 11) return []
    nums = Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i)
  }
  return nums.map((n) => (isla ? `${isla}-${n}` : String(n)))
}

export function lotesDePublicacion(id: number, textos: Array<string | null | undefined>, existe: (lote: string) => boolean): string[] {
  const fijos = MARCADOS_EN_HILO[id]
  if (fijos) {
    const falta = fijos.filter((l) => !existe(l))
    if (falta.length) console.warn(`[plano-vivo] ${id}: lote sin contorno ${falta.join(', ')}`)
    return falta.length ? [] : fijos
  }
  for (const t of textos) {
    const lotes = t ? lotesEnTexto(t) : []
    if (lotes.length && lotes.every(existe)) return lotes
  }
  return []
}
