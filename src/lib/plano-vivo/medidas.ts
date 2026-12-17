// El dibujo acotado de un lote: el frente siempre abajo (sobre la calle), las
// medidas de cada lado y la zona que queda dentro de los retiros.

import type { CotaDibujo, DibujoLote, LadoDibujo, Punto } from './tipos'

export interface LoteMensura {
  m2: number
  /** 1 = contorno antihorario. */
  giro: number
  /** Puntos del lado (varios si es curvo), largo en metros y retiro. */
  lados: Array<LadoMensura & { r: number }>
  /** Lados de la zona interior, con las mismas unidades. */
  interior: LadoMensura[]
}
interface LadoMensura { p: Punto[]; m: number }
export type Mensura = Record<string, LoteMensura>

const RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste']
/** El retiro de calle es de 4 m y el resto de 2: así se sabe cuál es el frente. */
const RETIRO_DE_CALLE = 3.5
const TOLERANCIA = 0.015

type Lado<L> = L & { a: Punto; b: Punto; puntos: Punto[]; normal: Punto }

function ladosDe<L extends LadoMensura>(lados: L[], giro: number): Array<Lado<L>> {
  return lados.map((s, i) => {
    const a = s.p[0], b = lados[(i + 1) % lados.length].p[0]
    const largo = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    // Hacia afuera del lote.
    const normal: Punto = [((b[1] - a[1]) / largo) * giro, (-(b[0] - a[0]) / largo) * giro]
    return { ...s, a, b, puntos: [...s.p, b], normal }
  })
}

const medioDe = ({ a, b, puntos }: Lado<LadoMensura>): Punto =>
  puntos.length > 2 ? puntos[Math.floor(puntos.length / 2)] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

/** 1 = antihorario, -1 = horario. La zona interior puede venir al revés que el lote. */
const sentido = (p: Punto[]) =>
  Math.sign(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y }, 0))

const cerca = (p: Punto, q: Punto) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.4

/**
 * Dibujo de los lotes de un aviso, o null si algo no cierra: lote que no está,
 * frente que no se puede saber o superficie publicada que no es la del lote.
 * Una medida equivocada es peor que ninguna.
 */
export function dibujoDe(lotes: string[], m2Publicado: number | null, mensura: Mensura | null): DibujoLote | null {
  const datos = lotes.map((l) => mensura?.[l])
  if (!datos.length || datos.some((d) => !d) || !m2Publicado) return null
  const unidades = datos as LoteMensura[]
  const coincide = (m2: number) => Math.abs(m2 - m2Publicado) / m2 <= TOLERANCIA
  const total = unidades.reduce((s, u) => s + u.m2, 0)
  if (!unidades.every((u) => coincide(u.m2)) && !coincide(total)) return null

  const todos = unidades.map((u) => ladosDe(u.lados, u.giro))
  const calles = todos.map((ls) => ls.filter((s) => s.r >= RETIRO_DE_CALLE).sort((x, y) => x.m - y.m))
  if (calles.some((c) => !c.length)) return null
  const frente = calles[0][0]

  // Girar para que el frente mire para abajo. En la pantalla la y crece hacia abajo.
  const giro = -Math.PI / 2 - Math.atan2(frente.normal[1], frente.normal[0])
  const [cos, sen] = [Math.cos(giro), Math.sin(giro)]
  const girar = ([x, y]: Punto): Punto => [x * cos - y * sen, -(x * sen + y * cos)]
  const puntos = todos.flat().flatMap((s) => s.puntos.map(girar))
  const x0 = Math.min(...puntos.map((p) => p[0])), y0 = Math.min(...puntos.map((p) => p[1]))
  const red = (n: number) => Math.round(n * 100) / 100
  const ubicar = (p: Punto): Punto => { const [x, y] = girar(p); return [red(x - x0), red(y - y0)] }

  const acotar = (s: Lado<LadoMensura>): CotaDibujo => {
    const [nx, ny] = girar(s.normal)
    return { metros: s.m, medio: ubicar(medioDe(s)), normal: [red(nx), red(ny)] }
  }

  const dibujados = todos.map((ls, n) => ({
    lote: lotes[n].replace('-', ''),
    contorno: ls.flatMap((s) => s.puntos.slice(0, -1).map(ubicar)),
    interior: unidades[n].interior.flatMap((s) => s.p.map(ubicar)),
    ladosInterior: ladosDe(unidades[n].interior, sentido(unidades[n].interior.flatMap((s) => s.p))).map(acotar),
    lados: ls.map((s): LadoDibujo => {
      return {
        ...acotar(s),
        frente: s === calles[n][0],
        // Entre dos lotes del mismo aviso, la línea del medio no lleva medida.
        compartido: todos.some((otros, k) => k !== n && otros.some((o) => (cerca(o.a, s.b) && cerca(o.b, s.a)) || (cerca(o.a, s.a) && cerca(o.b, s.b)))),
      }
    }),
  }))

  const otros = todos[0].filter((s) => s.r < RETIRO_DE_CALLE).map((s) => Math.round(s.r * 10) / 10)
  const parejo = otros.length > 0 && Math.max(...otros) - Math.min(...otros) <= 0.15
  // Fondo: solo en lotes de cuatro lados con los dos costados casi iguales.
  const i = todos[0].indexOf(frente), n = todos[0].length
  const [c1, c2] = [todos[0][(i + 1) % n].m, todos[0][(i + n - 1) % n].m]
  const azimut = (Math.atan2(frente.normal[0], frente.normal[1]) * 180) / Math.PI
  const norte = girar([0, 1])
  return {
    ancho: red(Math.max(...puntos.map((p) => p[0])) - x0),
    alto: red(Math.max(...puntos.map((p) => p[1])) - y0),
    unidades: dibujados,
    frente: frente.m,
    fondo: n === 4 && Math.abs(c1 - c2) < 1 ? (c1 + c2) / 2 : null,
    rumbo: RUMBOS[Math.round(((azimut + 360) % 360) / 45) % 8],
    esquina: calles[0].some((s) => Math.abs(s.normal[0] * frente.normal[0] + s.normal[1] * frente.normal[1]) < 0.7),
    norte: Math.round((Math.atan2(norte[0], -norte[1]) * 180) / Math.PI),
    retiros: parejo ? { frente: Math.round(frente.r * 10) / 10, resto: Math.round(otros[0]) } : null,
  }
}

/** 15.4 → "15,40". Es una medida de plano: siempre con dos decimales. */
export const metros = (n: number) => n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
