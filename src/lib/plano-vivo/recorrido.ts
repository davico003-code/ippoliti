// El camino por las calles del barrio desde el ingreso hasta el frente de un
// lote. La red sale de scripts/plano-vivo/calles.py, en las mismas coordenadas
// que los lotes (milésimas del ancho del plano).

import type { Punto, Recorrido } from './tipos'

export interface RedDeCalles {
  /** Metros por unidad del plano. */
  metros: number
  ingreso: number
  /** Nodos que dan al predio de la laguna. */
  laguna: number[]
  nodos: Punto[]
  tramos: Array<[number, number, Punto[]]>
}

/** Velocidad de barrio y paso tranquilo, en metros por minuto. */
const AUTO = 20_000 / 60
const A_PIE = 5_000 / 60

/** Lo máximo, en metros, entre el frente de un lote y el centro de su calle. */
const VEREDA = 30

const dist = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1])
const largo = (p: Punto[]) => p.slice(1).reduce((s, q, i) => s + dist(p[i], q), 0)
/** Siempre para arriba: nunca prometer menos tiempo del que lleva. */
const minutos = (m: number, ritmo: number) => Math.max(1, Math.ceil(m / ritmo))

interface Arbol { d: number[]; por: Array<{ de: number; puntos: Punto[] } | null> }

function caminos(red: RedDeCalles, desde: number[]): Arbol {
  const d = red.nodos.map(() => Infinity)
  const por: Arbol['por'] = red.nodos.map(() => null)
  const pendientes = new Set(red.nodos.map((_, i) => i))
  for (const n of desde) d[n] = 0
  while (pendientes.size) {
    let n = -1
    pendientes.forEach((i) => { if (n < 0 || d[i] < d[n]) n = i })
    pendientes.delete(n)
    if (d[n] === Infinity) break
    for (const [a, b, p] of red.tramos) {
      if (a !== n && b !== n) continue
      const otro = a === n ? b : a
      const total = d[n] + largo(p)
      if (total < d[otro]) { d[otro] = total; por[otro] = { de: n, puntos: a === n ? p : [...p].reverse() } }
    }
  }
  return { d, por }
}

const cache = new WeakMap<RedDeCalles, { ingreso: Arbol; laguna: Arbol | null }>()
function arboles(red: RedDeCalles) {
  let a = cache.get(red)
  if (!a) cache.set(red, (a = { ingreso: caminos(red, [red.ingreso]), laguna: red.laguna.length ? caminos(red, red.laguna) : null }))
  return a
}

/** Dónde corta el rayo p + t·n (t > 0) al segmento ab. */
function corte(p: Punto, n: Punto, a: Punto, b: Punto): number | null {
  const s: Punto = [b[0] - a[0], b[1] - a[1]]
  const den = n[0] * s[1] - n[1] * s[0]
  if (Math.abs(den) < 1e-9) return null
  const t = ((a[0] - p[0]) * s[1] - (a[1] - p[1]) * s[0]) / den
  const u = ((a[0] - p[0]) * n[1] - (a[1] - p[1]) * n[0]) / den
  return t > 0 && u >= 0 && u <= 1 ? t : null
}

interface Llegada { tramo: number; seg: number; punto: Punto; d: number }

/** El punto de la calle frente al lote: derecho por el frente si se sabe cuál es; si no, la calle más cercana. */
function llegada(red: RedDeCalles, desde: Punto, frente: Punto | null): Llegada | null {
  let mejor: Llegada | null = null
  const probar = (l: Llegada) => { if (!mejor || l.d < mejor.d) mejor = l }
  red.tramos.forEach(([, , p], tramo) => {
    for (let seg = 0; seg < p.length - 1; seg++) {
      const [a, b] = [p[seg], p[seg + 1]]
      if (frente) {
        const t = corte(desde, frente, a, b)
        if (t != null) probar({ tramo, seg, d: t, punto: [desde[0] + frente[0] * t, desde[1] + frente[1] * t] })
      } else {
        const [vx, vy] = [b[0] - a[0], b[1] - a[1]]
        const t = Math.min(1, Math.max(0, ((desde[0] - a[0]) * vx + (desde[1] - a[1]) * vy) / (vx * vx + vy * vy || 1)))
        const punto: Punto = [a[0] + vx * t, a[1] + vy * t]
        probar({ tramo, seg, punto, d: dist(desde, punto) })
      }
    }
  })
  return mejor
}

/** Las dos formas de llegar a un punto en medio de un tramo; gana la más corta. */
function hasta(red: RedDeCalles, arbol: Arbol, l: Llegada) {
  const [a, b, p] = red.tramos[l.tramo]
  const porA = [...p.slice(0, l.seg + 1), l.punto]
  const porB = [...p.slice(l.seg + 1).reverse(), l.punto]
  const [da, db] = [arbol.d[a] + largo(porA), arbol.d[b] + largo(porB)]
  return da <= db ? { d: da, nodo: a, final: porA } : { d: db, nodo: b, final: porB }
}

/**
 * @param centro del lote o del grupo de lotes
 * @param frente hacia dónde mira (vector unitario), si se conoce
 */
export function recorridoHasta(red: RedDeCalles, centro: Punto, contornos: Punto[][], frente: Punto | null): Recorrido | null {
  const l = llegada(red, centro, frente) ?? llegada(red, centro, null)
  if (!l) return null
  const { ingreso, laguna } = arboles(red)
  const fin = hasta(red, ingreso, l)
  if (!Number.isFinite(fin.d)) return null
  const partes: Punto[][] = [fin.final]
  for (let n = fin.nodo, v = ingreso.por[n]; v; n = v.de, v = ingreso.por[n]) partes.unshift(v.puntos)
  // Termina en el borde del lote, no en el medio.
  const haciaCalle: Punto = [(l.punto[0] - centro[0]) / (l.d || 1), (l.punto[1] - centro[1]) / (l.d || 1)]
  const bordes = contornos.flatMap((c) => c.map((q, i) => corte(centro, haciaCalle, q, c[(i + 1) % c.length])))
    .filter((t): t is number => t != null && t < l.d)
  const borde = bordes.length ? Math.max(...bordes) : 0
  // La calle por la que se entra no está en el plano: mejor nada que un tiempo inventado.
  if ((l.d - borde) * red.metros > VEREDA) return null
  const puntos = [...partes.flat(), [centro[0] + haciaCalle[0] * borde, centro[1] + haciaCalle[1] * borde] as Punto]
    .filter((p, i, todos) => !i || dist(p, todos[i - 1]) > 0.3)
    .map(([x, y]): Punto => [Math.round(x * 10) / 10, Math.round(y * 10) / 10])
  const metros = fin.d * red.metros
  return {
    puntos,
    metros: Math.round(metros / 10) * 10,
    enAuto: minutos(metros, AUTO),
    aLaLaguna: laguna ? minutos(hasta(red, laguna, l).d * red.metros, A_PIE) : null,
  }
}

/** El camino como trazo SVG, con las esquinas redondeadas como al doblar. */
export function trazoDe(p: Punto[], radio = 5): string {
  let d = `M${p[0].join(' ')}`
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]]
    const [la, lc] = [dist(a, b), dist(b, c)]
    const [ra, rc] = [Math.min(radio, la / 2) / la, Math.min(radio, lc / 2) / lc]
    d += ` L${(b[0] + (a[0] - b[0]) * ra).toFixed(1)} ${(b[1] + (a[1] - b[1]) * ra).toFixed(1)} Q${b.join(' ')} ${(b[0] + (c[0] - b[0]) * rc).toFixed(1)} ${(b[1] + (c[1] - b[1]) * rc).toFixed(1)}`
  }
  return `${d} L${p[p.length - 1].join(' ')}`
}
