// Dónde va cada cartel alrededor de su lote: sin pisarse entre sí, sin tapar
// otros lotes marcados y sin salirse de la pantalla. Lógica pura (testeada).

import type { ItemPlano } from './tipos'

export interface Caja { x: number; y: number; w: number; h: number }

export interface Grupo {
  clave: string
  items: ItemPlano[]
  /** Centro del grupo, en milésimas del plano. */
  cx: number
  cy: number
  nombre: string
  superficie: string | null
  precio: string
}

const nf = (n: number) => Math.round(n).toLocaleString('es-AR')

/** Junta los lotes que a este zoom quedan pegados (`k` = px por milésima). */
export function agrupar(items: ItemPlano[], k: number, distancia: number): Grupo[] {
  const con = items.filter((i) => i.centro)
  const padre = con.map((_, i) => i)
  const raiz = (i: number): number => (padre[i] === i ? i : (padre[i] = raiz(padre[i])))
  for (let i = 0; i < con.length; i++)
    for (let j = i + 1; j < con.length; j++) {
      const [a, b] = [con[i].centro!, con[j].centro!]
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) * k < distancia) padre[raiz(i)] = raiz(j)
    }
  const porRaiz = new Map<number, ItemPlano[]>()
  con.forEach((it, i) => porRaiz.set(raiz(i), [...(porRaiz.get(raiz(i)) ?? []), it]))
  return Array.from(porRaiz.values()).map(armarGrupo)
}

function armarGrupo(items: ItemPlano[]): Grupo {
  const cx = items.reduce((s, i) => s + i.centro![0], 0) / items.length
  const cy = items.reduce((s, i) => s + i.centro![1], 0) / items.length
  const clave = items.map((i) => i.id).sort((a, b) => a - b).join('-')
  if (items.length === 1) return { clave, items, cx, cy, nombre: items[0].nombre, superficie: items[0].superficie, precio: items[0].precio }

  const todosLotes = items.every((i) => i.esLote)
  const nums = items.flatMap((i) => i.lotes).map(Number).sort((a, b) => a - b)
  const seguidos = todosLotes && nums.every((n, i) => Number.isFinite(n) && (i === 0 || n === nums[i - 1] + 1))
  const sups = items.map((i) => i.m2).filter((n): n is number => n != null)
  const [min, max] = [Math.min(...sups), Math.max(...sups)]
  const montos = items.map((i) => i.monto)
  const conPrecio = montos.filter((n): n is number => n != null)
  const moneda = items.find((i) => i.moneda)?.moneda
  const iguales = conPrecio.length === items.length && new Set(conPrecio).size === 1
  const mismaMoneda = items.every((i) => !i.moneda || i.moneda === moneda)
  return {
    clave, items, cx, cy,
    nombre: seguidos
      ? `Lotes ${nums[0]} ${nums.length === 2 ? 'y' : 'al'} ${nums[nums.length - 1]}`
      : `${items.length} ${todosLotes ? 'lotes' : 'propiedades'}`,
    superficie: sups.length ? (Math.round(min) === Math.round(max) ? `${nf(min)} m² c/u` : `${nf(min)} a ${nf(max)} m²`) : null,
    precio: !conPrecio.length || !mismaMoneda ? 'Ver precios' : iguales ? `${moneda} ${nf(conPrecio[0])} c/u` : `Desde ${moneda} ${nf(Math.min(...conPrecio))}`,
  }
}

const PUNTO: Caja[] = [{ x: -13, y: -13, w: 26, h: 26 }]
const lotesDe = (p: Pedido) => (p.lotes?.length ? p.lotes : PUNTO)

const pisan = (a: Caja, b: Caja, aire = 0) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + aire) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + aire)

function cruza(ax: number, ay: number, bx: number, by: number, c: Caja): boolean {
  for (let i = 1; i < 12; i++) {
    const x = ax + ((bx - ax) * i) / 12, y = ay + ((by - ay) * i) / 12
    if (x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) return true
  }
  return false
}

/** `lotes`: cajas (px) de lo pintado, relativas al centro del grupo. */
export interface Pedido { clave: string; x: number; y: number; w: number; h: number; lotes?: Caja[] }
export interface Desvio { dx: number; dy: number }

/**
 * Desvío del CENTRO de cada cartel respecto de su lote. `zona` es lo visible y
 * `obstaculos` lo que flota encima (título, botones, tarjeta abierta).
 */
export function ubicarCarteles(pedidos: Pedido[], zona: Caja, obstaculos: Caja[], previos: Record<string, Desvio> = {}): Record<string, Desvio> {
  // El resultado depende de quién se ubica primero: se prueban varios órdenes
  // y queda el más prolijo.
  const ordenes = [
    pedidos,
    [...pedidos].sort((a, b) => a.y - b.y),
    [...pedidos].sort((a, b) => b.y - a.y),
    [...pedidos].sort((a, b) => a.x - b.x),
    [...pedidos].sort((a, b) => b.x - a.x),
  ]
  let mejor: { costo: number; out: Record<string, Desvio> } | null = null
  for (const o of ordenes) {
    const r = intentar(o, zona, obstaculos, previos)
    if (!mejor || r.costo < mejor.costo - 1) mejor = r
  }
  return mejor!.out
}

function intentar(pedidos: Pedido[], zona: Caja, obstaculos: Caja[], previos: Record<string, Desvio>) {
  const visibles = pedidos.filter((p) => p.x > zona.x && p.x < zona.x + zona.w && p.y > zona.y && p.y < zona.y + zona.h)
  const out: Record<string, Desvio> = {}
  for (const p of pedidos) out[p.clave] = previos[p.clave] ?? { dx: 0, dy: -(p.h / 2 + 26) }

  const caja = (p: Pedido, d: Desvio): Caja => ({ x: p.x + d.dx - p.w / 2, y: p.y + d.dy - p.h / 2, w: p.w, h: p.h })
  const costo = (p: Pedido, d: Desvio): number => {
    const c = caja(p, d)
    const fuera = Math.max(0, zona.x - c.x) + Math.max(0, c.x + c.w - zona.x - zona.w) + Math.max(0, zona.y - c.y) + Math.max(0, c.y + c.h - zona.y - zona.h)
    const largo = Math.hypot(d.dx, d.dy * 1.25)
    // Al cuadrado: mejor varias líneas medianas que una que cruce medio plano.
    let t = fuera * 90 + largo + (largo * largo) / 120
    const previo = previos[p.clave]
    if (previo) t += Math.min(40, Math.hypot(previo.dx - d.dx, previo.dy - d.dy) * 0.4)
    for (const o of obstaculos) t += pisan(c, o, 6) * 2
    for (const q of visibles) {
      // Ni el propio lote ni los otros quedan tapados.
      for (const l of lotesDe(q)) t += pisan(c, { x: q.x + l.x, y: q.y + l.y, w: l.w, h: l.h }) * 3
      if (q === p) continue
      const cq = caja(q, out[q.clave])
      t += pisan(c, cq, 8) * 2
      if (cruza(p.x, p.y, p.x + d.dx, p.y + d.dy, cq)) t += 400
      if (cruza(q.x, q.y, q.x + out[q.clave].dx, q.y + out[q.clave].dy, c)) t += 400
    }
    return t
  }
  for (let vuelta = 0; vuelta < 6; vuelta++) {
    let cambio = false
    for (const p of visibles) {
      let mejor = out[p.clave], cm = costo(p, mejor)
      const rx = Math.max(...lotesDe(p).map((l) => Math.max(-l.x, l.x + l.w))) - 13
      const ry = Math.max(...lotesDe(p).map((l) => Math.max(-l.y, l.y + l.h))) - 13
      for (const sep of [22, 44, 72, 108, 150]) {
        const ex = p.w / 2 + sep + rx, ey = p.h / 2 + sep + ry
        for (const fx of [-1, -0.6, -0.25, 0, 0.25, 0.6, 1])
          for (const fy of [-1, -0.5, 0, 0.5, 1]) {
            if (Math.abs(fx) < 1 && Math.abs(fy) < 1) continue
            const d = { dx: fx * ex, dy: fy * ey }, c = costo(p, d)
            if (c < cm - 0.5) { mejor = d; cm = c; cambio = true }
          }
      }
      out[p.clave] = mejor
    }
    if (!cambio) break
  }
  return { out, costo: visibles.reduce((s, p) => s + costo(p, out[p.clave]), 0) }
}
