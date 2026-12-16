// ¿Esta búsqueda es "un barrio con plano"? Entonces abre el plano en vez de la
// lista. Lo usan el middleware (links y buscador del inicio) y el listado (al
// elegir o escribir el barrio ahí). Sin datos pesados: entra en el bundle edge.

/** Solo nombres que no dejan dudas: "Vida" a secas son cinco barrios y va a la lista. */
const NOMBRES: Record<string, string> = {
  'vida lagoon': 'vida-lagoon',
  'vida crystal lagoon': 'vida-lagoon',
  'crystal lagoon': 'vida-lagoon',
  'vida 3': 'vida-lagoon',
  'vida club de campo': 'vida-club-de-campo',
  'vida club': 'vida-club-de-campo',
  'vida 1': 'vida-club-de-campo',
  'funes lakes': 'funes-lakes',
  'vida barrio cerrado': 'vida-barrio-cerrado',
  'barrio cerrado vida': 'vida-barrio-cerrado',
  'vida jardin': 'vida-jardin',
  'vida green': 'vida-green',
  'san sebastian': 'san-sebastian',
  'aguadas': 'aguadas',
  'las aguadas': 'aguadas',
  'la finca 1': 'la-finca-1',
  'la finca country club': 'la-finca-1',
  'haras de funes': 'haras-de-funes',
  'haras': 'haras-de-funes',
}

/** `&vista=lista`: pidió la lista a propósito ("Ver en lista"). */
export const VISTA_LISTA = 'vista=lista'

const limpio = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function barrioConPlano(texto: string): string | null {
  const t = limpio(texto)
  return NOMBRES[t] ?? NOMBRES[t.replace(/^barrio /, '').replace(/ funes$/, '')] ?? null
}

const CAMPANA = /^(utm_|fbclid$|gclid$|gbraid$|wbraid$|igsh)/
const SIN_EFECTO = new Set(['q', 'search', 'orden', 'moneda', 'operacion', 'op', 'operation'])

/** Ruta del plano, o null si la búsqueda tiene otro filtro (alquiler, tipo, precio…) y corresponde la lista. */
export function destinoPlanoVivo(params: URLSearchParams): string | null {
  const slug = barrioConPlano(params.get('q') ?? params.get('search') ?? '')
  if (!slug) return null
  const campana = new URLSearchParams()
  for (const [k, v] of Array.from(params.entries())) {
    if (CAMPANA.test(k)) campana.append(k, v)
    else if (v && v !== 'todos' && !SIN_EFECTO.has(k)) return null
  }
  // El plano muestra lo que está en venta.
  const operacion = (params.get('operacion') ?? params.get('op') ?? params.get('operation') ?? '').toLowerCase()
  if (!['', 'todos', 'venta', 'comprar', 'sale'].includes(operacion)) return null
  const qs = campana.toString()
  return `/barrios-privados/${slug}/disponibles${qs ? `?${qs}` : ''}`
}
