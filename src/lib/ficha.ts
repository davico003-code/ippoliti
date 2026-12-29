// Fichas white-label anónimas en verficha.casa.
//
// Cada ficha es un snapshot inmutable de una propiedad de Tokko, accesible vía
// un slug público de 8 chars. La ficha vive 60 días en Redis y NO se refetchea
// Tokko en cada view: el snapshot es la fuente de verdad mientras la ficha
// está activa. Excepción (29-dic-2026): las fotos de una propiedad nuestra son
// las de hoy (ver conMediosVigentes).
//
// Keys en Redis:
//   ficha:{slug}             → JSON Ficha (TTL 60d)
//   ficha:{slug}:stats       → JSON FichaStats (TTL 60d, mismo que ficha)
//   fichas:all               → SET con slugs vivos (sin TTL, cleanup lazy)
//   fichas:prop:{propertyId} → SET con los slugs de UNA propiedad (TTL 60d,
//                              se renueva con cada ficha). Lo lee Hilo para la
//                              tarjeta "Feedback" de la ficha interna.
//   ficha:{slug}:compartida  → contador de toques en "Compartir" dentro de la
//                              ficha (colega → su cliente). TTL 60d.

import { customAlphabet } from 'nanoid'
import { redis } from './redis'
import {
  getPropertyById,
  getAllPhotos,
  getBlueprintPhotos,
  getMainPhoto,
  formatPrice,
  getOperationType,
  getDescription,
  getRoofedArea,
  getTotalSurface,
  getLotSurface,
  translatePropertyType,
  translateTag,
  translateOrientation,
  translateDisposition,
  translateCondition,
  translateSituation,
  parseStreetOnly,
  type TokkoProperty,
} from './tokko'
import { esFotoR2 } from './fotos-fijas'

const TTL_SECONDS = 60 * 24 * 60 * 60 // 60d
const SET_KEY = 'fichas:all'
const KEY = (slug: string) => `ficha:${slug}`
const STATS_KEY = (slug: string) => `ficha:${slug}:stats`
const PROP_KEY = (propertyId: number) => `fichas:prop:${propertyId}`
const SHARES_KEY = (slug: string) => `ficha:${slug}:compartida`

// Alfabeto sin caracteres ambiguos (sin 0, O, l, I, 1)
const slugGen = customAlphabet('abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8)

export function generarSlug(): string {
  return slugGen()
}

export interface FichaSnapshot {
  fotos: string[]                    // URLs https absolutas (sin blueprints)
  blueprints: string[]               // URLs de planos (separados de fotos)
  ogImage: string | null             // foto principal alta res, https absoluta
  precio: string                     // formateado: "USD 285.000"
  precioRaw: number
  moneda: string                     // "USD" | "ARS"
  operacion: string                  // "Venta" | "Alquiler" | "Alquiler temporario"
  tipo: string                       // "Casa" | "Departamento" | ...
  tituloGenerico: string             // "Casa 4 amb en Funes"
  zonaAprox: string                  // "Funes" — último segmento de short_location
  zonaCompleta: string               // "Charquito, Roldán" — barrio, ciudad
  direccionCalle: string             // "Bv Sarmiento" — sin número (fichas viejas)
  // La dirección que muestra la ficha (David, 5-oct-2026: "exacta, o
  // aproximada si no la tenemos"), sin la zona: "Aconcagua 348", "Lote 56",
  // "Aconcagua al 300". Ausente = solo la zona. Las que arma Hilo la traen
  // exacta; las que se arman acá, la que ya publica la web.
  direccion?: string
  m2cubiertos: number | null
  m2totales: number | null
  m2terreno: number | null
  m2semicubiertos: number | null
  m2descubiertos: number | null
  ambientes: number | null
  dormitorios: number | null
  banos: number | null
  cocheras: number | null
  antiguedad: number | null
  // Campos opcionales (pueden faltar; UI debe tolerar undefined)
  expensas?: number                  // $ARS, undefined si 0 o no aplica
  orientacion?: string               // traducido: "Norte", "Sur", ...
  disposicion?: string               // traducido: "Frente", "Contrafrente"
  estado?: string                    // traducido: "Excelente", "Muy bueno"
  situacion?: string                 // traducido: "Vacío", "Inquilino"
  piso?: string                      // depto: "3", "PB"
  pisos?: number                     // casas: cantidad de plantas
  frenteM?: number                   // metros lineales del lote
  fondoM?: number                    // metros lineales del lote
  extras?: Array<{ name: string; value: string }>  // extra_attributes filtrados
  descripcion: string
  caracteristicas: string[]
  // El punto del mapa. Desde el 5-oct-2026 es el REAL (la ficha ya muestra la
  // dirección); las fichas anteriores lo tienen corrido 30-50 m.
  lat: number | null
  lng: number | null
}

export interface Ficha {
  slug: string
  propertyId: number
  notas: string                // notas internas, NUNCA renderizadas en /v
  origen?: 'tokko' | 'externa' // default tokko; 'externa' = importada a mano
  sourceUrl?: string           // URL original (Zonaprop), interna, NUNCA renderizada
  createdAt: string            // ISO
  expiresAt: string            // ISO (createdAt + 60d)
  revokedAt: string | null     // ISO si fue revocada manualmente
  /** 'no_disponible' = Hilo la revocó porque la propiedad se vendió/bajó: la página lo dice (30-sep-2026). */
  revokedReason?: 'no_disponible' | null
  generadoDesde: {
    ip: string
    userAgent: string
    createdAt: string
  }
  snapshot: FichaSnapshot
}

export interface FichaStats {
  views: number
  lastViewAt: string | null
  ips: string[]                // últimas 50, más recientes primero
}

// ── Construcción del snapshot desde Tokko ──────────────────────────────────

function pickOgImage(photos: ReturnType<typeof getAllPhotos>): string | null {
  // getAllPhotos devuelve sólo .image (no original). Para OG queremos la
  // versión más grande disponible, así que iteramos preferentemente .original.
  // Como los URLs ya son https absolutas en Tokko, basta con validar prefijo.
  for (const url of photos) {
    if (typeof url === 'string' && url.startsWith('https://')) return url
  }
  return null
}

function deriveZonaAprox(property: TokkoProperty): string {
  const loc = property.location
  if (!loc) return ''
  const parts = (loc.short_location || '').split('|').map(s => s.trim()).filter(Boolean)
  if (parts.length) return parts[parts.length - 1]
  return loc.name || ''
}

function deriveZonaCompleta(property: TokkoProperty): string {
  const loc = property.location
  if (!loc) return ''
  const parts = (loc.short_location || '').split('|').map(s => s.trim()).filter(Boolean)
  if (parts.length >= 2) return `${parts[parts.length - 1]}, ${parts[parts.length - 2]}`
  if (parts.length === 1) return parts[0]
  return loc.name || ''
}

function deriveTituloGenerico(tipo: string, ambientes: number | null, zona: string): string {
  const tipoStr = tipo || 'Propiedad'
  const ambStr = ambientes && ambientes > 0 ? `${ambientes} amb` : ''
  const zonaStr = zona ? `en ${zona}` : ''
  return [tipoStr, ambStr, zonaStr].filter(Boolean).join(' ')
}

// La dirección para la ficha: sin los tramos que repiten la zona ("- Cotos de
// la Alameda - Roldán") y solo si ubica algo más que el barrio (una altura, un
// lote o una esquina). La regla completa vive en Hilo
// (lib/fichas/direccion-ficha.ts); esta es la de las fichas que se arman acá.
const SEPARADOR_DIRECCION = /\s*[|,]\s*|\s+-\s*|\s*-\s+/
function normalizarLugar(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}
export function direccionParaFicha(cruda: string | null | undefined, zona: Array<string | null | undefined>): string | undefined {
  const nombres = new Set(zona.flatMap(z => (z || '').split(SEPARADOR_DIRECCION)).map(normalizarLugar).filter(Boolean))
  const d = (cruda || '')
    .replace(/\s+/g, ' ')
    .split(SEPARADOR_DIRECCION)
    .map(t => t.trim())
    .filter(t => {
      const n = normalizarLugar(t).replace(/^barrio (privado |cerrado |abierto )?/, '')
      return n && !nombres.has(n) && n !== 'argentina' && n !== 'santa fe' && !/^zona\b/.test(n)
    })
    .join(', ')
  const ubica = /\d/.test(d) || /\s(y|esq\.?|esquina)\s/i.test(d)
  return d && (d.match(/[a-záéíóúñ]/gi) || []).length >= 3 && ubica ? d.slice(0, 120) : undefined
}

function parseNum(v: unknown): number | null {
  const n = typeof v === 'string' ? parseFloat(v) : Number(v)
  return Number.isFinite(n) && n > 0 ? n : null
}

// El plano del barrio que suma Hilo (archivo `plano-barrio-<barrio>-<fecha>.jpg`)
// lleva el logo de SI estampado desde el 29-dic-2026: en una ficha neutra no va.
// Don Mateo es el único sin logo.
const PLANO_CON_SELLO = /\/plano-barrio-(?!don-mateo-)[^/]*$/

function extractBlueprints(property: TokkoProperty): string[] {
  const sinSello = (property.photos || []).filter(
    (p) => ![p.original, p.image].some((u) => PLANO_CON_SELLO.test((u || '').split('?')[0])),
  )
  return getBlueprintPhotos({ ...property, photos: sinSello }).filter(u => u.startsWith('https://'))
}

interface ExtraAttribute { name?: string; value?: string | number; is_expenditure?: boolean; is_measure?: boolean }
function pickExtras(property: TokkoProperty): Array<{ name: string; value: string }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = ((property as any).extra_attributes || []) as ExtraAttribute[]
  return raw
    .map(a => {
      const name = (a?.name || '').toString().trim()
      const value = (a?.value ?? '').toString().trim()
      return { name, value }
    })
    .filter(a => a.name && a.value && a.value !== '0' && a.value !== '0.00')
}

export function buildSnapshotFromTokko(property: TokkoProperty): FichaSnapshot {
  const fotosOrdenadas = (property.photos || [])
    .filter(p => !p.is_blueprint)
    .sort((a, b) => a.order - b.order)
  const esHttps = (u: unknown): u is string => typeof u === 'string' && u.startsWith('https://')

  // Galería: la copia de R2 (fotos.verficha.casa) cuando la hay, no la firmada
  // de Supabase. La firmada vence a los 90 días de firmada y Hilo la rota cada
  // 45 (ver lib/fotos-fijas.ts): una ficha creada al final del ciclo podía
  // quedarse sin fotos antes de sus 60 días, en un link que el agente ya mandó,
  // y fichas-salud no la curaba (trata .supabase.co como propia). La de R2 es
  // permanente, ya viene achicada (Imagen.tsx pide el ancho justo) y su dominio
  // es el neutro: no asoma la marca.
  const fotosPlanas = fotosOrdenadas
    .map(p => (esFotoR2(p.r2) ? p.r2 : p.original || p.image))
    .filter(esHttps)

  // La vista previa (og:image) sigue saliendo de la JPG: la copia de R2 es
  // WebP y la tarjeta de WhatsApp no siempre se arma con WebP. Si no hay JPG,
  // cualquiera de la galería.
  const ogImage =
    pickOgImage(fotosOrdenadas.map(p => p.original || p.image).filter(esHttps)) ||
    pickOgImage(fotosPlanas) ||
    (() => {
      const main = getMainPhoto(property)
      return main && main.startsWith('https://') ? main : null
    })()

  const op = property.operations?.[0]
  const priceObj = op?.prices?.[0]

  const tipo = translatePropertyType(property.type?.name)
  const ambientes = property.room_amount || null
  const zonaAprox = deriveZonaAprox(property)

  // El punto real (la ficha ya muestra la dirección; correrlo no protegía nada)
  const realLat = property.geo_lat ? parseFloat(property.geo_lat) : NaN
  const realLng = property.geo_long ? parseFloat(property.geo_long) : NaN
  const hayPunto = Number.isFinite(realLat) && Number.isFinite(realLng) && !(realLat === 0 && realLng === 0)
  const lat: number | null = hayPunto ? realLat : null
  const lng: number | null = hayPunto ? realLng : null

  // Direccion calle: prefiero real_address (sin marketing) sobre address
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const realAddr = (property as any).real_address || property.address || ''
  const direccionCalle = parseStreetOnly(realAddr)
  // La que ya publica la web (el feed de Hilo no trae la exacta: Hilo se la
  // completa a las fichas que arma un agente).
  const direccion = direccionParaFicha(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (property as any).real_address || property.fake_address || property.address,
    [property.location?.full_location, property.location?.name],
  )

  // Expensas — undefined si 0 o no aplica
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const expRaw = (property as any).expenses
  const expensas = typeof expRaw === 'number' && expRaw > 0 ? expRaw : undefined

  // Floor / floors_amount
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const piso = ((property as any).floor || '').toString().trim() || undefined
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pisosRaw = (property as any).floors_amount
  const pisos = typeof pisosRaw === 'number' && pisosRaw > 0 ? pisosRaw : undefined

  return {
    fotos: fotosPlanas,
    blueprints: extractBlueprints(property),
    ogImage,
    precio: formatPrice(property),
    precioRaw: priceObj?.price ?? 0,
    moneda: priceObj?.currency ?? '',
    operacion: getOperationType(property),
    tipo,
    tituloGenerico: deriveTituloGenerico(tipo, ambientes, zonaAprox),
    zonaAprox,
    zonaCompleta: deriveZonaCompleta(property),
    direccionCalle,
    ...(direccion ? { direccion } : {}),
    m2cubiertos: getRoofedArea(property),
    m2totales: getTotalSurface(property),
    m2terreno: getLotSurface(property),
    m2semicubiertos: parseNum(property.semiroofed_surface) ?? null,
    m2descubiertos: parseNum(property.unroofed_surface) ?? null,
    ambientes,
    dormitorios: property.suite_amount || null,
    banos: property.bathroom_amount || null,
    cocheras: property.parking_lot_amount || null,
    antiguedad: typeof property.age === 'number' && property.age >= 0 ? property.age : null,
    expensas,
    orientacion: translateOrientation(property.orientation) || undefined,
    disposicion: translateDisposition(property.disposition) || undefined,
    estado: translateCondition(property.property_condition) || undefined,
    situacion: translateSituation(property.situation) || undefined,
    piso,
    pisos,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    frenteM: parseNum((property as any).front_measure) ?? undefined,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fondoM: parseNum((property as any).depth_measure) ?? undefined,
    extras: pickExtras(property),
    descripcion: getDescription(property),
    caracteristicas: Array.from(
      new Set((property.tags || []).map(t => translateTag(t.name)).filter(Boolean)),
    ),
    lat,
    lng,
  }
}

// ── CRUD ────────────────────────────────────────────────────────────────────

export async function crearFicha(input: {
  propertyId: number
  notas?: string
  ip: string
  userAgent: string
}): Promise<{ slug: string; url: string; expiresAt: string; ficha: Ficha }> {
  const property = await getPropertyById(input.propertyId)
  const snapshot = buildSnapshotFromTokko(property)

  // Slug único — retry hasta 5 veces ante colisión (probabilidad astronómicamente baja)
  let slug = generarSlug()
  for (let i = 0; i < 5; i++) {
    const exists = await redis.exists(KEY(slug))
    if (!exists) break
    slug = generarSlug()
  }

  const now = new Date()
  const expiresAt = new Date(now.getTime() + TTL_SECONDS * 1000)

  const ficha: Ficha = {
    slug,
    propertyId: input.propertyId,
    notas: (input.notas || '').trim(),
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    revokedAt: null,
    generadoDesde: {
      ip: input.ip || 'unknown',
      userAgent: input.userAgent || 'unknown',
      createdAt: now.toISOString(),
    },
    snapshot,
  }

  const initialStats: FichaStats = { views: 0, lastViewAt: null, ips: [] }

  await redis.set(KEY(slug), JSON.stringify(ficha), { ex: TTL_SECONDS })
  await redis.set(STATS_KEY(slug), JSON.stringify(initialStats), { ex: TTL_SECONDS })
  await redis.sadd(SET_KEY, slug)
  await indexarFichaPorPropiedad(input.propertyId, slug)

  // El audio narrado YA NO se precachea automáticamente al crear la ficha.
  // Pasamos a opt-in: la generación se dispara desde /admin/audio para evitar
  // consumir créditos de ElevenLabs en propiedades no seleccionadas. Si no
  // hay audio cacheado, el componente AudioSummary directamente no se renderiza.

  const domain = process.env.NEXT_PUBLIC_NEUTRAL_DOMAIN || 'verficha.casa'
  return {
    slug,
    url: `https://${domain}/${slug}`,
    expiresAt: ficha.expiresAt,
    ficha,
  }
}

// ── Ficha externa (importada a mano desde Zonaprop / colega) ────────────────
//
// Genera una ficha verficha.casa PROPIA a partir de datos cargados a mano. El
// snapshot resultante es indistinguible de uno de Tokko para el renderer de
// /v/[slug]: misma forma, marca SI-neutra, sin rastro del portal de origen.
// Las fotos ya vienen re-hosteadas en Vercel Blob (el caller las sube), así la
// ficha no depende del CDN del competidor.

export interface FichaExternaInput {
  titulo: string
  descripcion: string
  fotos: string[]              // URLs https (idealmente ya en Vercel Blob)
  operacion: string           // 'Venta' | 'Alquiler'
  tipo: string                // 'Casa' | 'Departamento' | ...
  precioRaw: number
  moneda: string              // 'USD' | 'ARS'
  zona: string
  direccion?: string | null
  m2cubiertos: number | null
  m2terreno: number | null
  ambientes: number | null
  dormitorios: number | null
  banos: number | null
  cocheras?: number | null
  caracteristicas?: string[]
  // Coords reales (si el portal las trae, ej. Argenprop). Si no vienen, se
  // geocodifican desde la zona en crearFichaExterna. Se les aplica offset de
  // privacidad igual que a las de Tokko.
  lat?: number | null
  lng?: number | null
}

// Saca el nombre del portal del título/descripción para que la ficha se vea
// 100% propia ("Casa Venta 3 Dorm. en Funes - Zonaprop" → sin "- Zonaprop").
const PORTAL_TERMS = /\s*[-|·]?\s*\b(zonaprop|argenprop|mercado\s?libre|properati|inmoup|navent)\b/gi
export function stripPortal(s: string): string {
  return (s || '').replace(PORTAL_TERMS, '').replace(/\s{2,}/g, ' ').trim()
}

function formatPrecioManual(precioRaw: number, moneda: string): string {
  if (!precioRaw || precioRaw <= 0) return 'Consultar'
  return `${moneda || 'USD'} ${precioRaw.toLocaleString('es-AR')}`
}

function buildExternalFeatures(input: FichaExternaInput): string[] {
  const provided = (input.caracteristicas || []).map(stripPortal).map(s => s.trim()).filter(Boolean)
  if (provided.length > 0) return Array.from(new Set(provided))

  return Array.from(new Set([
    input.ambientes ? `${input.ambientes} ambientes` : '',
    input.dormitorios ? `${input.dormitorios} dormitorios` : '',
    input.banos ? `${input.banos} baños` : '',
    input.cocheras ? `${input.cocheras} cocheras` : '',
    input.m2cubiertos ? `${input.m2cubiertos} m² cubiertos` : '',
    input.m2terreno ? `${input.m2terreno} m² terreno` : '',
  ].map(stripPortal).map(s => s.trim()).filter(Boolean)))
}

export function buildSnapshotManual(input: FichaExternaInput): FichaSnapshot {
  const tipo = input.tipo?.trim() || 'Propiedad'
  const ambientes = input.ambientes ?? null
  const zonaAprox = (input.zona || '').trim()
  const titulo =
    stripPortal(input.titulo) || deriveTituloGenerico(tipo, ambientes, zonaAprox)
  const fotos = (input.fotos || []).filter(u => typeof u === 'string' && u.startsWith('https://'))

  // Coords: si vienen (del portal o geocodificadas), tal cual.
  const hayPunto = input.lat != null && input.lng != null && Number.isFinite(input.lat) && Number.isFinite(input.lng)
  const lat: number | null = hayPunto ? (input.lat as number) : null
  const lng: number | null = hayPunto ? (input.lng as number) : null
  const direccion = direccionParaFicha(stripPortal(input.direccion || ''), [zonaAprox])

  return {
    fotos,
    blueprints: [],
    ogImage: fotos[0] || null,
    precio: formatPrecioManual(input.precioRaw, input.moneda),
    precioRaw: input.precioRaw > 0 ? input.precioRaw : 0,
    moneda: input.moneda || '',
    operacion: input.operacion?.trim() || 'Venta',
    tipo,
    tituloGenerico: titulo,
    zonaAprox,
    zonaCompleta: zonaAprox,
    direccionCalle: stripPortal(input.direccion || ''),
    ...(direccion ? { direccion } : {}),
    m2cubiertos: input.m2cubiertos,
    m2totales: null,
    m2terreno: input.m2terreno,
    m2semicubiertos: null,
    m2descubiertos: null,
    ambientes,
    dormitorios: input.dormitorios,
    banos: input.banos,
    cocheras: input.cocheras ?? null,
    antiguedad: null,
    descripcion: stripPortal(input.descripcion),
    caracteristicas: buildExternalFeatures(input),
    lat,
    lng,
  }
}

export async function crearFichaExterna(input: {
  manual: FichaExternaInput
  sourceUrl: string
  ip: string
  userAgent: string
}): Promise<{ slug: string; url: string; expiresAt: string; snapshot: FichaSnapshot }> {
  const snapshot = buildSnapshotManual(input.manual)

  let slug = generarSlug()
  for (let i = 0; i < 5; i++) {
    const exists = await redis.exists(KEY(slug))
    if (!exists) break
    slug = generarSlug()
  }

  const now = new Date()
  const expiresAt = new Date(now.getTime() + TTL_SECONDS * 1000)

  const ficha: Ficha = {
    slug,
    propertyId: 0,                       // sin id de Tokko: no precachea audio
    notas: '',
    origen: 'externa',
    sourceUrl: (input.sourceUrl || '').trim(),
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    revokedAt: null,
    generadoDesde: {
      ip: input.ip || 'unknown',
      userAgent: input.userAgent || 'unknown',
      createdAt: now.toISOString(),
    },
    snapshot,
  }

  const initialStats: FichaStats = { views: 0, lastViewAt: null, ips: [] }

  await redis.set(KEY(slug), JSON.stringify(ficha), { ex: TTL_SECONDS })
  await redis.set(STATS_KEY(slug), JSON.stringify(initialStats), { ex: TTL_SECONDS })
  await redis.sadd(SET_KEY, slug)

  const domain = process.env.NEXT_PUBLIC_NEUTRAL_DOMAIN || 'verficha.casa'
  return { slug, url: `https://${domain}/${slug}`, expiresAt: ficha.expiresAt, snapshot }
}

export async function getFicha(slug: string): Promise<Ficha | null> {
  const raw = await redis.get<string>(KEY(slug))
  if (!raw) return null
  return typeof raw === 'string' ? JSON.parse(raw) : (raw as Ficha)
}

// Cuánto se espera a Hilo antes de mostrar la ficha con lo guardado. La respuesta
// queda en cache una hora, así que casi siempre es instantánea.
const ESPERA_MEDIOS_MS = 2500

/**
 * La ficha con las fotos de HOY, si la propiedad es nuestra y sigue publicada (y
 * con los planos de hoy, si se compartió antes de que tuviera). El snapshot
 * guarda direcciones de fotos: cuando en Hilo se cambia una foto, la vieja se
 * borra y la ficha ya compartida quedaba con cuadros rotos (29-dic-2026: 63
 * fichas, 19 con la portada caída). Precio, textos y datos siguen siendo los del
 * día en que se mandó. Si Hilo no contesta, la propiedad se bajó o es de un
 * colega, queda lo guardado.
 */
export async function conMediosVigentes(ficha: Ficha): Promise<Ficha> {
  if (!ficha.propertyId || ficha.propertyId <= 0 || ficha.revokedAt) return ficha
  let reloj: ReturnType<typeof setTimeout> | undefined
  try {
    const property = await Promise.race([
      getPropertyById(ficha.propertyId),
      new Promise<null>((ok) => {
        reloj = setTimeout(() => ok(null), ESPERA_MEDIOS_MS)
      }),
    ])
    if (!property) return ficha
    const { fotos, blueprints, ogImage } = buildSnapshotFromTokko(property)
    if (!fotos.length) return ficha
    const planos = ficha.snapshot.blueprints?.length ? ficha.snapshot.blueprints : blueprints
    return { ...ficha, snapshot: { ...ficha.snapshot, fotos, blueprints: planos, ogImage } }
  } catch {
    return ficha
  } finally {
    clearTimeout(reloj)
  }
}

export async function getFichaStats(slug: string): Promise<FichaStats> {
  const raw = await redis.get<string>(STATS_KEY(slug))
  if (!raw) return { views: 0, lastViewAt: null, ips: [] }
  return typeof raw === 'string' ? JSON.parse(raw) : (raw as FichaStats)
}

export async function listFichas(): Promise<Array<Ficha & { stats: FichaStats }>> {
  const slugs = (await redis.smembers(SET_KEY)) as string[]
  if (!slugs.length) return []

  const results: Array<Ficha & { stats: FichaStats }> = []
  const stale: string[] = []

  for (const slug of slugs) {
    const ficha = await getFicha(slug)
    if (!ficha) {
      stale.push(slug)
      continue
    }
    const stats = await getFichaStats(slug)
    results.push({ ...ficha, stats })
  }

  // Lazy cleanup: el TTL de la key expira por su cuenta pero el SET no
  if (stale.length) await redis.srem(SET_KEY, ...stale)

  results.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  return results
}

// Reemplaza las fotos del snapshot (ej. tras re-hostear en Blob) preservando
// el TTL. Lo usa el cron de salud de fichas para auto-curar fichas externas.
export async function actualizarFotosFicha(slug: string, fotos: string[]): Promise<boolean> {
  const ficha = await getFicha(slug)
  if (!ficha) return false
  const limpias = fotos.filter(u => typeof u === 'string' && u.startsWith('https://'))
  if (!limpias.length) return false
  ficha.snapshot = { ...ficha.snapshot, fotos: limpias, ogImage: limpias[0] }
  const ttl = await redis.ttl(KEY(slug))
  const ex = ttl > 0 ? ttl : TTL_SECONDS
  await redis.set(KEY(slug), JSON.stringify(ficha), { ex })
  return true
}

// Soft-delete: la ficha queda en Redis pero con revokedAt seteado, y el GET
// público devuelve 410 (not-found neutro). Preserva TTL para que se autolimpie.
export async function revocarFicha(slug: string): Promise<boolean> {
  const ficha = await getFicha(slug)
  if (!ficha) return false
  if (ficha.revokedAt) return true // idempotente

  ficha.revokedAt = new Date().toISOString()
  const ttl = await redis.ttl(KEY(slug))
  const ex = ttl > 0 ? ttl : TTL_SECONDS
  await redis.set(KEY(slug), JSON.stringify(ficha), { ex })
  return true
}

// User-agents que NO deben sumar a las stats: crawlers de Open Graph y bots
// de preview de WhatsApp / Telegram / Facebook / Twitter / LinkedIn / etc.
// Compartido entre el route handler /api/ficha/[slug] y la página /v/[slug]
// para que el conteo sea consistente sin importar quién dispara el track.
export const BOT_UA_RE =
  /(bot|crawler|spider|slurp|facebookexternalhit|whatsapp|preview|telegram|skype|linkedin|embed|fetch)/i

export function isLikelyBot(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false
  return BOT_UA_RE.test(userAgent)
}

// Índice propiedad → slugs (para que Hilo cuente cuántas veces se compartió
// una propiedad sin recorrer todas las fichas). Los slugs vencidos quedan en
// el SET hasta que expire: el lector los descarta porque ya no tienen stats.
export async function indexarFichaPorPropiedad(propertyId: number, slug: string): Promise<void> {
  if (!propertyId || propertyId <= 0) return
  try {
    await redis.sadd(PROP_KEY(propertyId), slug)
    await redis.expire(PROP_KEY(propertyId), TTL_SECONDS)
  } catch {
    // El índice es para métricas: nunca rompe la creación de la ficha.
  }
}

// Toque en "Compartir" dentro de la ficha. Un mismo dispositivo (IP) cuenta
// una vez cada 10 min por ficha, para que abrir y cerrar el menú no infle.
export async function trackShare(slug: string, ip: string): Promise<boolean> {
  const ttl = await redis.ttl(KEY(slug))
  if (ttl <= 0) return false
  const dedupe = await redis.set(`ficha:${slug}:compartida:ip:${(ip || 'unknown').slice(0, 64)}`, 1, { nx: true, ex: 600 })
  if (dedupe === null) return false
  const n = await redis.incr(SHARES_KEY(slug))
  if (n === 1) await redis.expire(SHARES_KEY(slug), ttl)
  return true
}

// Tracking de view: incrementa contador, anota IP (cap 50). Preserva TTL.
export async function trackView(slug: string, ip: string): Promise<void> {
  const ttl = await redis.ttl(STATS_KEY(slug))
  if (ttl <= 0) return // ficha expirada, no tracking

  const current = await getFichaStats(slug)
  const cleanIp = (ip || 'unknown').slice(0, 64)
  const ips = [cleanIp, ...current.ips.filter(i => i !== cleanIp)].slice(0, 50)

  const next: FichaStats = {
    views: (current.views || 0) + 1,
    lastViewAt: new Date().toISOString(),
    ips,
  }
  await redis.set(STATS_KEY(slug), JSON.stringify(next), { ex: ttl })
}
