// Una sola tarjeta por edificio en el listado de /propiedades.
//
// Varias unidades del mismo edificio ocupaban seis tarjetas casi iguales. Acá se
// juntan las que YA pasaron los filtros: con "2 dormitorios" la tarjeta trae solo
// las de 2, y si queda una sola se ve como siempre. El contador y el mapa siguen
// contando unidades.
//
// Mismo edificio = misma calle y cuadra Y mismo punto en el mapa. La dirección
// sola no alcanza ("Salta 2020 - Piso 02" y "Salta al 2000" son el mismo; dos
// edificios distintos pueden estar en la misma cuadra).
//
// `edificios.ts` tiene su propia regla (dirección idéntica) porque de ella salen
// las direcciones web de /edificios/[slug], que no se mueven.

import { esOportunidadConsultanos, type TokkoProperty } from './tokko'

const TIPO_DEPARTAMENTO = 2
/** Dos cargas del mismo edificio caen a lo sumo a unos metros. */
const METROS_MISMO_PUNTO = 35

export interface TarjetaListado {
  /** La unidad que da la foto, el precio "desde" y el lugar en el orden. */
  principal: TokkoProperty
  /** Todas las del edificio que pasaron los filtros, de menor a mayor precio.
   *  Con una sola, la tarjeta es la de siempre. */
  unidades: TokkoProperty[]
}

function sinAcentos(t: string) {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

/** "Rosario - Centro - San Juan al 2000" y "San Juan 2050 - Piso 3" → "san juan 2000". */
export function calleYCuadra(direccion: string | null | undefined): string | null {
  const t = sinAcentos(String(direccion ?? '')).replace(/^\s*(rosario|funes|roldan)\s*-\s*([a-z ]+-\s*)?/, '')
  const m = t.match(/((?:\d{1,2} de )?[a-z][a-z. ]*?)\s*(?:\bal\b)?\s*(\d{3,5})\b/)
  if (!m) return null
  const calle = m[1].replace(/[ .]+/g, ' ').trim()
  return calle ? `${calle} ${Math.floor(Number(m[2]) / 100) * 100}` : null
}

/** Dirección del edificio, sin piso ni departamento. */
export function direccionDelEdificio(direccion: string | null | undefined): string {
  return String(direccion ?? '')
    .replace(/^\s*(Rosario|Funes|Rold[áa]n)\s*-\s*([^-\d]+-\s*)?/i, '')
    .replace(/\s*[-–,]\s*(piso|departamento|depto|dpto|unidad)\b.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function filtrarNumero(v: string | null | undefined): number | null {
  const n = parseFloat(String(v ?? ''))
  return Number.isFinite(n) && n !== 0 ? n : null
}

function metros(a: TokkoProperty, b: TokkoProperty): number {
  const [la, lo, lb, lob] = [a.geo_lat, a.geo_long, b.geo_lat, b.geo_long].map(filtrarNumero)
  if (la == null || lo == null || lb == null || lob == null) return Infinity
  const dy = (la - lb) * 111_320
  const dx = (lo - lob) * 111_320 * Math.cos((la * Math.PI) / 180)
  return Math.hypot(dx, dy)
}

const direccionDe = (p: TokkoProperty) => p.fake_address || p.address
const operacionDe = (p: TokkoProperty) => p.operations?.[0]?.operation_type

/** La altura, solo si es la real: "al 2000" o un número redondo es la cuadra. */
function alturaExacta(direccion: string | null | undefined): number | null {
  const m = sinAcentos(String(direccion ?? '')).match(/[a-z.]\s*(\d{3,5})\b/)
  if (!m || /\bal\s*\d{3,5}\b/.test(m.input ?? '')) return null
  const n = Number(m[1])
  return n % 100 === 0 ? null : n
}

function mismoEdificio(a: TokkoProperty, b: TokkoProperty): boolean {
  if (operacionDe(a) !== operacionDe(b)) return false
  // Pesos y dólares no se comparan: el "Desde" sería mentira.
  const [ma, mb] = [precioPublicado(a)?.moneda, precioPublicado(b)?.moneda]
  if (ma && mb && ma !== mb) return false
  // "Salta 2020" y "Salta 2044" son vecinos; "Salta al 2000" puede ser cualquiera.
  const [na, nb] = [alturaExacta(direccionDe(a)), alturaExacta(direccionDe(b))]
  if (na && nb && na !== nb) return false
  const exacta = sinAcentos(direccionDe(a) ?? '').trim() === sinAcentos(direccionDe(b) ?? '').trim()
  // "Urquiza al 2000" escrito igual en dos avisos puede tener el punto corrido.
  return metros(a, b) <= (exacta ? 500 : METROS_MISMO_PUNTO)
}

/** Precio a la vista; null si va "Consultar precio". */
export function precioPublicado(p: TokkoProperty): { monto: number; moneda: string } | null {
  if (p.web_price === false) return null
  const pr = p.operations?.[0]?.prices?.[0]
  return pr && pr.price > 0 ? { monto: pr.price, moneda: pr.currency } : null
}

/**
 * Junta las unidades del mismo edificio respetando el orden recibido. El grupo
 * ocupa el lugar de su primera unidad; ordenando por precio, el de la más barata,
 * que es el precio que muestra.
 */
export function agruparUnidades(propiedades: TokkoProperty[], porPrecio = false): TarjetaListado[] {
  const grupos: TokkoProperty[][] = []
  const porCuadra = new Map<string, TokkoProperty[][]>()
  for (const p of propiedades) {
    const clave = p.type?.id === TIPO_DEPARTAMENTO && !esOportunidadConsultanos(p.id)
      ? calleYCuadra(direccionDe(p)) : null
    const candidatos = clave ? porCuadra.get(clave) ?? [] : []
    const grupo = candidatos.find(g => g.every(u => mismoEdificio(u, p)))
    if (grupo) { grupo.push(p); continue }
    const nuevo = [p]
    grupos.push(nuevo)
    if (clave) porCuadra.set(clave, [...candidatos, nuevo])
  }
  const tarjetas = grupos.map(g => {
    const unidades = g.length > 1
      ? g.slice().sort((a, b) => (precioPublicado(a)?.monto ?? 1e15) - (precioPublicado(b)?.monto ?? 1e15))
      : g
    return { principal: unidades[0], unidades }
  })
  if (!porPrecio) return tarjetas
  const lugar = new Map(propiedades.map((p, i) => [p.id, i]))
  return tarjetas.sort((a, b) => (lugar.get(a.principal.id) ?? 0) - (lugar.get(b.principal.id) ?? 0))
}

/** "39 a 137", "2 y 3" (seguidos y con `y`) o "98": rango corto para la línea de datos. */
export function rango(valores: Array<number | null | undefined>, seguidosConY = false): string | null {
  const v = valores.filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0)
  if (!v.length) return null
  const f = (n: number) => Math.round(n).toLocaleString('es-AR')
  const [min, max] = [Math.min(...v), Math.max(...v)]
  if (f(min) === f(max)) return f(min)
  return `${f(min)} ${seguidosConY && max - min === 1 ? 'y' : 'a'} ${f(max)}`
}
