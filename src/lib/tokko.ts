import { condicionesTemporario, type PrecioTemporario, type TemporadaFeed } from './temporarios';
import { normalizeArWhatsapp } from './phone'
import { normalizarTitulo } from './titulo'
import { corregirTipo } from './correcciones'
import { conFotosFijas, esFotoR2 } from './fotos-fijas';
// SECURITY: la API key de Tokko es SERVER-ONLY (process.env.TOKKO_API_KEY).
// Se eliminó el fallback a NEXT_PUBLIC_TOKKO_API_KEY (se inlineaba en el bundle
// del cliente). Para fetches desde el cliente, usar el proxy /api/propiedades.

function getApiKey(): string {
  const key = process.env.TOKKO_API_KEY
  if (!key) throw new Error('TOKKO_API_KEY is not configured')
  return key
}
const BASE_URL = 'https://www.tokkobroker.com/api/v1';

// --- Types (basadas en respuesta real de la API) ---

export interface TokkoPhoto {
  description: string | null;
  image: string;
  is_blueprint: boolean;
  is_front_cover: boolean;
  order: number;
  original: string;
  thumb: string;
  /** Anchos ya achicados en R2 (Hilo, 22-oct-2026): URL del de 1920. Ver lib/fotos-fijas.ts. */
  r2?: string;
}

export interface TokkoPrice {
  currency: string;
  is_promotional: boolean;
  period: number | null;
  price: number;
}

export interface TokkoOperation {
  operation_id: number;
  /** 'Temporary rent' = alquiler temporario (feed de HILO desde 24-sep-2026). */
  operation_type: 'Sale' | 'Rent' | 'Temporary rent';
  prices: TokkoPrice[];
  /** Título del aviso de ESTA operación (feed de HILO, solo en venta+alquiler). */
  title?: string | null;
  /** Solo 'Temporary rent': valores y condiciones cargados en HILO (26-sep-2026). */
  temporada?: TemporadaFeed | null;
}

export interface TokkoPropertyType {
  code: string;
  id: number;
  name: string;
}

export interface TokkoLocation {
  id: number;
  name: string;
  full_location: string;
  short_location: string;
  divisions?: { id: number; name: string }[];
}

export interface TokkoTag {
  id: number;
  name: string;
  type: number;
}

export interface TokkoVideo {
  id: number;
  title: string;
  description: string;
  url: string;
  player_url: string;
  provider: string;
  provider_id: number;
  video_id: string;
  order: number;
}

export interface TokkoProperty {
  id: number;
  /** Dirección web fija que manda HILO ("900000592-duplex-en-…"): no cambia
   *  aunque se rehaga el título. Ver generatePropertySlug. */
  public_slug?: string | null;
  publication_title: string;
  address: string;
  fake_address: string;
  real_address: string;
  reference_code: string;
  description: string;
  description_only: string;
  rich_description: string;
  age: number;
  // Superficies — la API devuelve strings
  roofed_surface: string;
  surface: string;
  total_surface: string;
  semiroofed_surface: string;
  unroofed_surface: string;
  lot_number: string;
  room_amount: number;
  bathroom_amount: number;
  toilet_amount: number;
  parking_lot_amount: number;
  covered_parking_lot: number;
  suite_amount: number;
  floors_amount: number;
  floor: string;
  photos: TokkoPhoto[];
  operations: TokkoOperation[];
  type: TokkoPropertyType;
  location: TokkoLocation;
  geo_lat: string | null;
  geo_long: string | null;
  web_price: boolean;
  is_starred_on_web: boolean;
  /** Loop de la portada (Hilo, solo destacadas que lo tienen). Ver PortadaViva. */
  portada_viva?: string | null;
  /** Baja de precio reciente (Hilo, 22-oct-2026: solo las que bajaron en los
   *  últimos 90 días, ≥ 2 %). La usa la tele de la oficina ("Bajó USD X"). */
  rebaja?: { anterior: number; moneda: string; fecha: string } | null;
  status: number;
  deleted_at: string | null;
  /** Última edición de la propiedad en Hilo (ISO). Solo la usa el sitemap (lastmod). */
  last_update?: string | null;
  /** Alta de la propiedad (ISO, viene en el detalle). Va al datePosted del JSON-LD. */
  created_at?: string | null;
  tags: TokkoTag[];
  videos: TokkoVideo[];
  property_condition: string | null;
  orientation: string | null;
  disposition: string | null;
  situation: string | null;
  files: { file: string }[];
  public_url: string;
  development: { id: number; name: string } | null;
  producer: {
    id: number;
    name: string;
    phone: string | null;
    cellphone?: string | null;
    email: string | null;
    picture: string | null;
  } | null;
  // Enriquecimiento opcional server-side: URL del audio narrado de la
  // propiedad (Vercel Blob) si fue generado en /admin/audio. Populado por
  // enrichCardsWithAudio() en los endpoints que sirven listados al cliente.
  audioUrl?: string | null;
  /** Agente que atiende (nombre + foto). Lo manda el listado de HILO para la
   *  pastilla de las tarjetas; undefined = el feed no lo trajo (se pide aparte). */
  agente?: { name: string; picture: string } | null;
  /** Barrio cerrado según HILO (0230; null = no se sabe). Tokko no lo manda. */
  barrio_cerrado?: boolean | null;
  /** Comodidades tildadas en HILO ("pool", "pileta comun", "parrilla"…);
   *  undefined = el feed no las trajo. El buscador filtra "con pileta" con esto. */
  comodidades?: string[];
}

export interface TokkoMeta {
  limit: number;
  next: string | null;
  offset: number;
  previous: string | null;
  total_count: number;
}

export interface TokkoListResponse {
  meta: TokkoMeta;
  objects: TokkoProperty[];
}

// --- Helpers ---

// Tokko devuelve campos extra que NO están declarados en las interfaces (p. ej.
// location.url = "/api/v1/location/{id}/"). Cuando el array completo cruza el
// boundary server→client, Next.js serializa esos campos al HTML y Google los
// indexa como URLs bloqueadas por robots.txt.
//
// sanitizeProperty reconstruye el objeto property dejando SOLO los campos
// declarados, así nada interno de la API de Tokko llega al HTML.
export function sanitizeProperty(p: TokkoProperty): TokkoProperty {
  // corregirTipo: repara al vuelo propiedades mal tipificadas en el CRM (p. ej.
  // un departamento cargado como casa), que si no rompen los filtros y la
  // agrupación por edificio. Ver lib/correcciones.ts.
  return corregirTipo({
    id: p.id,
    ...(p.public_slug ? { public_slug: p.public_slug } : {}),
    // Títulos cargados TODO EN MAYÚSCULAS se pasan a mayúscula/minúscula.
    // No afecta el slug (generatePropertySlug pasa todo a minúsculas).
    publication_title: normalizarTitulo(p.publication_title),
    address: p.address,
    fake_address: p.fake_address,
    real_address: p.real_address,
    reference_code: p.reference_code,
    description: p.description,
    description_only: p.description_only,
    rich_description: p.rich_description,
    age: p.age,
    roofed_surface: p.roofed_surface,
    surface: p.surface,
    total_surface: p.total_surface,
    semiroofed_surface: p.semiroofed_surface,
    unroofed_surface: p.unroofed_surface,
    lot_number: p.lot_number,
    room_amount: p.room_amount,
    bathroom_amount: p.bathroom_amount,
    toilet_amount: p.toilet_amount,
    parking_lot_amount: p.parking_lot_amount,
    covered_parking_lot: p.covered_parking_lot,
    suite_amount: p.suite_amount,
    floors_amount: p.floors_amount,
    floor: p.floor,
    photos: (p.photos ?? []).map((ph) => ({
      description: ph.description,
      image: ph.image,
      is_blueprint: ph.is_blueprint,
      is_front_cover: ph.is_front_cover,
      order: ph.order,
      original: ph.original,
      thumb: ph.thumb,
      ...(ph.r2 ? { r2: ph.r2 } : {}),
    })),
    operations: (p.operations ?? []).map((op) => ({
      operation_id: op.operation_id,
      operation_type: op.operation_type,
      ...(op.title ? { title: normalizarTitulo(op.title) } : {}),
      // Temporario: valores y condiciones de HILO (no perderlos al sanear).
      ...(op.temporada ? { temporada: op.temporada } : {}),
      prices: (op.prices ?? []).map((pr) => ({
        currency: pr.currency,
        is_promotional: pr.is_promotional,
        period: pr.period,
        price: pr.price,
      })),
    })),
    type: p.type
      ? { code: p.type.code, id: p.type.id, name: p.type.name }
      : (p.type as TokkoPropertyType),
    location: p.location
      ? {
          id: p.location.id,
          name: p.location.name,
          full_location: p.location.full_location,
          short_location: p.location.short_location,
          divisions: p.location.divisions
            ? p.location.divisions.map((d) => ({ id: d.id, name: d.name }))
            : undefined,
        }
      : (p.location as TokkoLocation),
    geo_lat: p.geo_lat,
    geo_long: p.geo_long,
    web_price: p.web_price,
    is_starred_on_web: p.is_starred_on_web,
    status: p.status,
    deleted_at: p.deleted_at,
    ...(p.created_at ? { created_at: p.created_at } : {}),
    tags: (p.tags ?? []).map((t) => ({ id: t.id, name: t.name, type: t.type })),
    videos: (p.videos ?? []).map((v) => ({
      id: v.id,
      title: v.title,
      description: v.description,
      url: v.url,
      player_url: v.player_url,
      provider: v.provider,
      provider_id: v.provider_id,
      video_id: v.video_id,
      order: v.order,
    })),
    property_condition: p.property_condition,
    orientation: p.orientation,
    disposition: p.disposition,
    situation: p.situation,
    files: (p.files ?? []).map((f) => ({ file: f.file })),
    public_url: p.public_url,
    development: p.development
      ? { id: p.development.id, name: p.development.name }
      : null,
    producer: p.producer
      ? {
          id: p.producer.id,
          name: p.producer.name,
          phone: p.producer.phone ?? null,
          cellphone: p.producer.cellphone ?? null,
          email: p.producer.email ?? null,
          picture: p.producer.picture ?? null,
        }
      : null,
    // undefined = el feed no lo trajo (Tokko / HILO viejo) → la tarjeta lo pide aparte.
    ...(p.agente !== undefined ? { agente: p.agente } : {}),
    ...(p.barrio_cerrado != null ? { barrio_cerrado: p.barrio_cerrado } : {}),
    ...(Array.isArray(p.comodidades) ? { comodidades: p.comodidades } : {}),
    ...(p.portada_viva ? { portada_viva: p.portada_viva } : {}),
    ...(p.rebaja ? { rebaja: p.rebaja } : {}),
  });
}

// ─── Productor (asesor asignado en Tokko) ───────────────────────────────────
//
// Tokko expone el `producer` por property — quien recibe las consultas. Antes
// la ficha mostraba "David Flores" hardcodeado y el WhatsApp iba al número
// general; ahora cada propiedad rutea al asesor real.

const FALLBACK_WA_NUMBER = '5493413340916'
const FALLBACK_PRODUCER_NAME = 'SI INMOBILIARIA'

// Normaliza un teléfono crudo a formato wa.me (54 + 9 + área + número, sin
// símbolos). Si no se puede inferir, devuelve el número general.
export function getProducerWhatsappNumber(property: TokkoProperty): string {
  // David (broker) no atiende consultas directas: sus propiedades rutean al
  // WhatsApp de la Sucursal Funes (mismo número que el fallback general),
  // aunque el CRM tenga cargado su celular personal.
  const producerName = (property.producer?.name || '').toLowerCase()
  if (producerName.includes('david') && producerName.includes('flores')) {
    return FALLBACK_WA_NUMBER
  }
  const raw = property.producer?.cellphone || property.producer?.phone || ''
  // normalizeArWhatsapp maneja el 0 de larga distancia y el 54 duplicado (antes
  // '+54 0341...' → '5490341...' con el 0 pegado = wa.me roto).
  return normalizeArWhatsapp(raw) || FALLBACK_WA_NUMBER
}

export function getProducerName(property: TokkoProperty): string {
  return property.producer?.name?.trim() || FALLBACK_PRODUCER_NAME
}

// Las propiedades que caen en la línea central de ventas (las de David, que es
// broker, y las sin captador) ROTAN: el botón pasa por /w/ficha/<id> y Hilo
// elige al agente de turno de la sucursal, con el mismo reparto que los anuncios
// (David, 21-oct-2026: "que les llegue directamente a ellos", no a su WhatsApp).
// Lo de un agente sigue yendo directo a su WhatsApp.
export function rotaPorTurno(property: TokkoProperty): boolean {
  return getProducerWhatsappNumber(property) === FALLBACK_WA_NUMBER && Number(property.id) > 0
}

// `saludo` lleva el nombre de quien atiende; si rota, lo pone Hilo ({agente}).
function urlConsultaWhatsapp(property: TokkoProperty, armarTexto: (saludo: string) => string): string {
  if (rotaPorTurno(property)) {
    return `/w/ficha/${property.id}?text=${encodeURIComponent(armarTexto('{agente}'))}`
  }
  const text = armarTexto(getProducerName(property))
  return `https://wa.me/${getProducerWhatsappNumber(property)}?text=${encodeURIComponent(text)}`
}

// Construye el wa.me con mensaje pre-armado dirigido al productor real.
export function buildPropertyWhatsappUrl(property: TokkoProperty, slug: string): string {
  const address = property.fake_address || property.address || ''
  const code = property.reference_code ? ` (cod ${property.reference_code})` : ''
  const url = `https://siinmobiliaria.com/propiedades/${slug}`
  return urlConsultaWhatsapp(property, (name) => `Hola ${name}, te escribo por la propiedad ${address}${code}.\n\n${url}`)
}

// Pedido de visita ("Agendar visita" de la ficha): el chat se abre con el agente
// que Hilo le asignó al lead (agendar-visita devuelve `agente`). Este número es
// el RESPALDO si Hilo no contesta: la línea de la ficha (el captador; las de
// David y las sin captador, la central). Antes iba SIEMPRE a la central salvo
// alquileres de Roldán, y le llegaban a David hasta las de otros agentes.
export function numeroVisitaWhatsapp(property: TokkoProperty): string {
  return getProducerWhatsappNumber(property)
}

// Botón "Llamar" de la ficha: el MISMO número que su WhatsApp (el captador; las
// propiedades de David → su WhatsApp), así la línea de consultas es una sola —
// igual que en MELI y Argenprop. Antes estaba fijo al (341) 334-0916, la línea
// de WhatsApp que Meta bloqueó el 3-sep.
export function getProducerCallHref(property: TokkoProperty): string {
  return `tel:+${getProducerWhatsappNumber(property)}`
}

export function getProducerPhoneDisplay(property: TokkoProperty): string {
  const d = getProducerWhatsappNumber(property).replace(/^549/, '')
  if (d.length !== 10) return d
  return d.startsWith('11')
    ? `(11) ${d.slice(2, 6)}-${d.slice(6)}`
    : `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
}

// Variante para propiedades sin precio publicado (web_price: false): mismo
// número (productor real con fallback al general) y misma estructura de
// mensaje que buildPropertyWhatsappUrl, pero pidiendo el precio.
export function buildPriceConsultWhatsappUrl(property: TokkoProperty, slug: string): string {
  const address = property.fake_address || property.address || ''
  const code = property.reference_code ? ` (cod ${property.reference_code})` : ''
  const url = `https://siinmobiliaria.com/propiedades/${slug}`
  return urlConsultaWhatsapp(property, (name) => `Hola ${name}! Quiero consultar el precio de la propiedad ${address}${code}.\n\n${url}`)
}

/**
 * La dirección de la ficha. Manda la que HILO fijó al publicarla: antes salía
 * siempre del título, y rehacer un título le cambiaba la dirección (el 2-dic-2026,
 * 170 de golpe: Google volvió a empezar de cero con esas fichas). El título queda
 * de respaldo para lo que llegue sin dirección fija.
 */
export function generatePropertySlug(property: TokkoProperty): string {
  if (property.public_slug?.startsWith(`${property.id}-`)) return property.public_slug;
  const base =
    property.publication_title ||
    property.fake_address ||
    property.address ||
    `propiedad-${property.id}`;
  const slugified = base
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${property.id}-${slugified}`;
}

export function getIdFromSlug(slug: string): number {
  return parseInt(slug.split('-')[0], 10);
}

export function getMainPhoto(property: TokkoProperty): string | null {
  if (!property.photos || property.photos.length === 0) return null;
  const cover = property.photos.find((p) => p.is_front_cover && !p.is_blueprint);
  const first = property.photos.find((p) => !p.is_blueprint);
  return (cover || first || property.photos[0]).image;
}

export function getAllPhotos(property: TokkoProperty): string[] {
  if (!property.photos || property.photos.length === 0) return [];
  return property.photos
    .filter((p) => !p.is_blueprint)
    .sort((a, b) => a.order - b.order)
    .map((p) => p.image);
}

export function getBlueprintPhotos(property: TokkoProperty): string[] {
  if (!property.photos || property.photos.length === 0) return [];
  return property.photos
    .filter((p) => p.is_blueprint)
    .sort((a, b) => a.order - b.order)
    .map((p) => p.image);
}

// Mapea operation_type de Tokko a español
/**
 * La operación que se muestra en la card y en la ficha.
 *
 * Una propiedad puede estar publicada en venta Y alquiler a la vez. Tomar
 * operations[0] a ciegas la publica con la operación equivocada cuando esa
 * primera vino sin precio cargado: así el galpón en alquiler de USD 1.300
 * aparecía como "Venta · Consultar precio". Preferimos la operación que tiene
 * un precio real; si ninguna lo tiene, queda la primera.
 */
export function operacionPrincipal(
  property: Pick<TokkoProperty, 'operations'>,
): TokkoOperation | null {
  const ops = property.operations ?? [];
  if (ops.length === 0) return null;
  return ops.find((op) => (op.prices ?? []).some((p) => p.price > 0)) ?? ops[0];
}

/**
 * Pone al frente la operación que el visitante está buscando (filtro Venta /
 * Alquiler del listado, o `?operacion=` en la ficha). Las cards, el mapa, el
 * sheet y la ficha eligen operación con `operacionPrincipal`, que prefiere la
 * que tiene precio cargado: con la buscada primero, una propiedad mixta se
 * comporta como una de ESA operación (precio principal, cartel, costos de
 * ingreso) y la otra queda de secundaria. Si la buscada vino SIN precio, la
 * vista queda solo con ella para que la otra no le gane ("VENTA · USD 450.000"
 * dentro del listado de alquileres). La propiedad original no se muta.
 */
export function priorizarOperacion<T extends Pick<TokkoProperty, 'operations'>>(
  property: T,
  operationType: TokkoOperation['operation_type'] | null,
): T {
  if (!operationType || !property.operations?.length) return property;
  const selected = property.operations.find((op) => op.operation_type === operationType);
  if (!selected) return property;
  if (property.operations[0] === selected && property.operations.length === 1) return property;
  const conPrecio = (selected.prices ?? []).some((p) => p.price > 0);
  if (!conPrecio) return { ...property, operations: [selected] };
  return { ...property, operations: [selected, ...property.operations.filter((op) => op !== selected)] };
}

export function getOperationType(property: TokkoProperty): string {
  const op = operacionPrincipal(property);
  if (!op) return '';
  return operacionEnEspanol(op.operation_type);
}

// Color canónico del badge de operación. Fuente única de verdad: antes esta
// lógica estaba copiada en 6 componentes y "Venta" quedó pintado inconsistente
// (verde en /propiedades, rojo en home/detalle). Convención unificada:
//   Venta → verde de marca · Alquiler (y temporario) → rojo oscuro (pedido de
//   David) · resto (permutas, etc.) → violeta.
export function operationBadgeColor(operation: string): string {
  if (operation === 'Venta') return '#1A5C38';
  // Rojo franco, no bordó (David, 14-sep-2026: #991B1B y #B91C1C le seguían
  // pareciendo bordó). Sigue por debajo del rojo de marca #F40009.
  if (operation.startsWith('Alquiler')) return '#DC2626';
  return '#7c3aed';
}

// Extrae el nombre de calle sin número, para mostrar en /v sin filtrar dirección.
//   "Bv Sarmiento 578" → "Bv Sarmiento"
//   "Casilda 621 - Villa Elvira - Funes" → "Casilda"
//   "Bv Sarmiento al 500" → "Bv Sarmiento" (drop conectores finales)
export function parseStreetOnly(address: string | null | undefined): string {
  const a = (address || '').replace(/\s+/g, ' ').trim()
  if (!a) return ''
  const m = a.match(/^(.+?)\s+\d/)
  let street = m ? m[1] : a
  street = street.replace(/[-,.]+$/, '').trim()
  // Drop palabras conectoras finales que aparecen en formatos tipo "Calle al 500"
  const stopWords = new Set(['al', 'a', 'esquina', 'esq', 'y'])
  const words = street.split(' ')
  while (words.length > 1 && stopWords.has(words[words.length - 1].toLowerCase())) {
    words.pop()
  }
  return words.join(' ')
}

// ─── Oportunidades "Consultanos" ─────────────────────────────────────────────
// Propiedades que se publican SIN precio en toda la web por decisión comercial:
// al leer el feed se les fuerza web_price=false (el monto no se expone) y las
// cards/ficha muestran el CTA "Consultanos · Oportunidad" en lugar del precio.
// Además quedan fijas al frente de "Nuestra selección" en el inicio.
export const OPORTUNIDADES_CONSULTANOS = new Set<number>([
  8382331, // Casa 4 dormitorios — San Marino, Funes Hills
]);

export function esOportunidadConsultanos(id: number | null | undefined): boolean {
  return id != null && OPORTUNIDADES_CONSULTANOS.has(id);
}

// Exportada: las rutas que proxyean el feed de Hilo directo (sin pasar por
// getProperties/getPropertyById) también tienen que aplicarla, o el monto se
// filtra por la API (pasó con /api/propiedades/[id] y el panel de la ficha).
export function ocultarPrecioOportunidad<T extends Pick<TokkoProperty, 'id' | 'web_price'>>(p: T): T {
  return esOportunidadConsultanos(p.id) ? { ...p, web_price: false } : p;
}

// Único lugar de verdad sobre si una propiedad publica precio. Devuelve el
// precio formateado, o null cuando corresponde "Consultar precio": la
// propiedad está tildada "Sin Precio" en Tokko (web_price: false — la API
// igual manda el monto en operations, NO exponerlo) o no tiene precio cargado.
type ConDescripcion = Partial<Pick<TokkoProperty, 'description' | 'description_only' | 'rich_description'>>;

export function esTemporario(property: Pick<TokkoProperty, 'operations'>): boolean {
  return operacionPrincipal(property)?.operation_type === 'Temporary rent';
}

/**
 * Precios del temporario ("ARS 900.000 / quincena", "ARS 1.500.000 / mes"):
 * salen de los renglones "Quincena:" / "Mes:" de la descripción (ver
 * lib/temporarios.ts); sin ellos, el precio de la operación, tomado por mes.
 */
export function preciosTemporario(
  property: Pick<TokkoProperty, 'operations' | 'web_price'> & ConDescripcion,
): PrecioTemporario[] {
  if (property.web_price === false) return [];
  const op = (property.operations ?? []).find((o) => o.operation_type === 'Temporary rent');
  const p = op?.prices?.[0];
  const precioFeed = p && p.price > 0 ? `${p.currency} ${p.price.toLocaleString('es-AR')}` : null;
  return condicionesTemporario(getDescription(property), op?.temporada, precioFeed).precios;
}

export function mostrarPrecio(
  property: Pick<TokkoProperty, 'operations' | 'web_price'> & ConDescripcion,
): string | null {
  if (property.web_price === false) return null;
  // Misma operación que elige getOperationType, para que el precio y el cartel
  // de Venta/Alquiler nunca se contradigan.
  const op = operacionPrincipal(property);
  if (!op) return null;
  if (!op.prices || op.prices.length === 0) return null;
  const p = op.prices[0];
  if (!p.price || p.price === 0) return null;
  if (op.operation_type === 'Temporary rent') {
    // La lista liviana del feed no trae descripción: sin ella no se sabe si el
    // monto es por quincena o por mes, así que va sin período (no inventarlo).
    // Desde que HILO manda `temporada` (también en la lista liviana) el período es seguro.
    const conTexto = Boolean(op.temporada || property.description || property.description_only || property.rich_description);
    const t = conTexto ? preciosTemporario(property)[0] : null;
    if (t) return `${t.texto} / ${t.periodo}`;
    return `${p.currency} ${p.price.toLocaleString('es-AR')}`;
  }
  const formatted = p.price.toLocaleString('es-AR');
  const suffix = op.operation_type === 'Rent' ? '/mes' : '';
  return `${p.currency} ${formatted}${suffix ? ' ' + suffix : ''}`;
}

export function formatPrice(
  property: Pick<TokkoProperty, 'operations' | 'web_price'> & ConDescripcion,
): string {
  return mostrarPrecio(property) ?? 'Consultar precio';
}

function operacionEnEspanol(type: TokkoOperation['operation_type']): string {
  if (type === 'Sale') return 'Venta';
  if (type === 'Rent') return 'Alquiler';
  if (type === 'Temporary rent') return 'Alquiler temporario';
  const raw = String(type).toLowerCase();
  if (raw.includes('temporary') || raw.includes('vacation')) return 'Alquiler temporario';
  return String(type);
}

/**
 * Reescribe la operación dentro de un título ("… en alquiler …" → "… en venta
 * …"). Espejo de `tituloParaOperacion` de HILO: es el respaldo para cuando el
 * feed todavía no trae `operations[].title`.
 */
function tituloParaOperacion(title: string, operationType: TokkoOperation['operation_type']): string {
  const target =
    operationType === 'Rent' ? 'en alquiler' : operationType === 'Temporary rent' ? 'en alquiler temporario' : 'en venta';
  const patrones: RegExp[] = [
    /\ben\s+venta\s+y\s+alquiler\b/i,
    /\ben\s+venta\s+o\s+permuta\b/i,
    /\ba\s+la\s+venta\b/i,
    /\ben\s+venta\b/i,
    /\ben\s+alquiler\b/i,
  ];
  for (const re of patrones) {
    if (re.test(title)) return title.replace(re, target);
  }
  return title;
}

/**
 * El título que se MUESTRA de una propiedad. Las que están en venta y alquiler
 * aparecen una sola vez en la web, pero cada operación tiene su título (David,
 * 21-sep-2026): se muestra el de la operación principal, que es la que el
 * visitante está mirando si vino de un filtro (`priorizarOperacion`).
 *
 * OJO: es solo para mostrar. El slug/URL sigue saliendo de `publication_title`.
 */
export function tituloVisible(
  property: Pick<TokkoProperty, 'publication_title' | 'operations'>,
): string {
  const base = property.publication_title ?? '';
  const op = operacionPrincipal(property);
  if (!op) return base;
  if (op.title?.trim()) return op.title.trim();
  const tipos = new Set(
    (property.operations ?? [])
      .filter((o) => (o.prices?.[0]?.price ?? 0) > 0)
      .map((o) => o.operation_type),
  );
  return tipos.size > 1 ? tituloParaOperacion(base, op.operation_type) : base;
}

/**
 * Todas las operaciones publicadas CON precio, para las propiedades que están
 * en venta y alquiler a la vez: la ficha y la card muestran los dos valores
 * (pedido de David, 21-sep-2026). La primera es siempre la misma que eligen
 * `operacionPrincipal`/`mostrarPrecio`, así el precio grande no cambia. Vacío
 * cuando la propiedad no publica precio ("Sin Precio" / oportunidad).
 */
export function preciosPorOperacion(
  property: Pick<TokkoProperty, 'operations' | 'web_price'>,
): { operacion: string; precio: string }[] {
  if (property.web_price === false) return [];
  const principal = operacionPrincipal(property);
  const ops = (property.operations ?? []).filter((op) => (op.prices?.[0]?.price ?? 0) > 0);
  const vistas = new Set<string>();
  return ops
    .sort((a, b) => (a === principal ? -1 : b === principal ? 1 : 0))
    .filter((op) => {
      // Una sola línea por tipo de operación (el feed puede repetirlas).
      if (vistas.has(op.operation_type)) return false;
      vistas.add(op.operation_type);
      return true;
    })
    .map((op) => {
      const p = op.prices[0];
      // Temporario de HILO: el precio de la operación es por quincena, salvo
      // estadía mínima de un mes (HILO manda entonces precio_quincena null).
      const suffix =
        op.operation_type === 'Temporary rent'
          ? op.temporada
            ? op.temporada.precio_quincena == null && op.temporada.precio_mes != null ? ' / mes' : ' / quincena'
            : ''
          : op.operation_type === 'Rent' ? ' /mes' : '';
      return {
        operacion: operacionEnEspanol(op.operation_type),
        precio: `${p.currency} ${p.price.toLocaleString('es-AR')}${suffix}`,
      };
    });
}

// Superficie cubierta principal (en m²), parseando el string de la API
export function getRoofedArea(property: TokkoProperty): number | null {
  const v = parseFloat(property.roofed_surface);
  return v > 0 ? v : null;
}

// Superficie total = cubierta + semicubierta (David, 22-oct-2026). Si la total
// cargada falta, es más chica que esa suma o es igual al lote (dato sucio que
// viene de Tokko), manda la suma: antes la ficha decía "Sup. total" con la
// cubierta sola (213 en vez de 300) o con el terreno.
export function getTotalSurface(property: TokkoProperty): number | null {
  const total = parseFloat(property.total_surface);
  const roofed = parseFloat(property.roofed_surface);
  const semi = parseFloat(property.semiroofed_surface);
  const surface = parseFloat(property.surface);
  const construida = Math.round(((roofed > 0 ? roofed : 0) + (semi > 0 ? semi : 0)) * 100) / 100;
  if (construida > 0) {
    const totalCreible = total > 0 && total >= construida - 0.5 && total !== surface;
    return totalCreible ? total : construida;
  }
  if (total > 0) return total;
  if (surface > 0) return surface;
  return null;
}

// Superficie del terreno/lote (campo "surface" en Tokko)
export function getLotSurface(property: TokkoProperty): number | null {
  const v = parseFloat(property.surface);
  return v > 0 ? v : null;
}

// Determina si la propiedad es un terreno/lote
export function isLand(property: TokkoProperty): boolean {
  const name = (property.type?.name ?? '').toLowerCase();
  return name === 'land' || name === 'terreno';
}

// Un monoambiente es un departamento sin dormitorio separado. En el feed viene
// con suite_amount === 0 (dormitorios) y a lo sumo 1 ambiente. El patrón viejo
// `suite_amount || room_amount` lo mostraba como "1 dorm" porque, al ser 0 el
// suite_amount, caía al fallback room_amount (= 1). Detectarlo deja mostrar
// "Monoambiente" en vez de "1 dorm". Se restringe a departamentos: hay casas
// con suite_amount 0 por dato faltante que NO son monoambientes.
type DatosDormitorios = Pick<TokkoProperty, 'suite_amount' | 'room_amount'> & { type?: { id?: number; name?: string } | null };

export function isMonoambiente(property: DatosDormitorios): boolean {
  const typeName = (property.type?.name ?? '').toLowerCase();
  const isApartment =
    property.type?.id === 2 ||
    typeName === 'apartment' ||
    typeName === 'departamento' ||
    typeName === 'depto';
  return isApartment && property.suite_amount === 0 && (property.room_amount ?? 0) <= 1;
}

// Dormitorios para MOSTRAR: un monoambiente tiene 0, nunca cae a room_amount (= 1).
export function dormitoriosDe(property: DatosDormitorios): number {
  return isMonoambiente(property) ? 0 : property.suite_amount || property.room_amount || 0;
}

// "2 dorm" / "Monoambiente" / null: el dato de las tarjetas, siempre desde acá.
export function textoDormitorios(property: DatosDormitorios, unidad = 'dorm'): string | null {
  if (isMonoambiente(property)) return 'Monoambiente';
  const n = dormitoriosDe(property);
  return n > 0 ? `${n} ${unidad}` : null;
}

// ─── Traducciones inglés → español ──────────────────────────────────────────

const TYPE_ES: Record<string, string> = {
  'Land': 'Terreno',
  'House': 'Casa',
  'Apartment': 'Departamento',
  'Office': 'Oficina',
  'Store': 'Local comercial',
  'Bussiness Premises': 'Local comercial',
  'Garage': 'Cochera',
  'Warehouse': 'Galpón',
  'Building': 'Edificio',
  'Country House': 'Casa de campo',
  'Countryside': 'Campo / Chacra',
  'Condo': 'Condominio',
  'Farm': 'Campo',
  'PH': 'PH',
}

export function translatePropertyType(name: string | undefined | null): string {
  if (!name) return ''
  return TYPE_ES[name] ?? name
}

// ─── Tipología por ID (única fuente de verdad) ───────────────────────────────
// Mapa explícito de Tokko PROPERTY_TYPE_CHOICES → label en español. El filtrado
// y el label de las cards se hacen por `type.id` exacto contra este mapa, NUNCA
// por substring de nombre (p.ej. "warehouse" contiene "house" → un filtro por
// nombre arrastraba galpones bajo "Casa"). Un id desconocido cae a 'Otros',
// jamás a 'Casa'.
export const PROPERTY_TYPE_LABELS: Record<number, string> = {
  1: 'Terreno', 2: 'Departamento', 3: 'Casa', 4: 'Casa quinta', 5: 'Oficina',
  7: 'Local comercial', 9: 'Campo', 10: 'Cochera', 12: 'Galpón', 13: 'PH',
  14: 'Depósito', 24: 'Galpón',
}

export function propertyTypeLabelById(id: number | undefined | null): string {
  if (id == null) return 'Otros'
  return PROPERTY_TYPE_LABELS[id] ?? 'Otros'
}

// Grupos del filtro de tipología: cada opción lleva su(s) id(s) de Tokko.
// 12 y 24 (Galpón / Warehouse) se agrupan bajo la misma opción "Galpón".
// El dropdown surface solo los grupos con al menos un id presente en el
// inventario cargado (ver PropiedadesView).
export const TYPE_FILTER_GROUPS: { value: string; label: string; ids: number[] }[] = [
  { value: 'terreno',     label: 'Terreno',         ids: [1] },
  { value: 'departamento', label: 'Departamento',   ids: [2] },
  { value: 'casa',        label: 'Casa',            ids: [3] },
  { value: 'casa-quinta', label: 'Casa quinta',     ids: [4] },
  { value: 'oficina',     label: 'Oficina',         ids: [5] },
  { value: 'local',       label: 'Local comercial', ids: [7] },
  { value: 'campo',       label: 'Campo',           ids: [9] },
  { value: 'cochera',     label: 'Cochera',         ids: [10] },
  { value: 'galpon',      label: 'Galpón',          ids: [12, 24] },
  { value: 'ph',          label: 'PH',              ids: [13] },
  { value: 'deposito',    label: 'Depósito',        ids: [14] },
]

const CONDITION_ES: Record<string, string> = {
  'Excellent': 'Excelente',
  'Very good': 'Muy bueno',
  'Good': 'Bueno',
  'Recicled': 'Reciclado',
  'To refurbish': 'A reciclar',
  '---': '',
  'excelente': 'Excelente',
  'bueno': 'Bueno',
}

export function translateCondition(value: string | undefined | null): string {
  if (!value || value === '---') return ''
  return CONDITION_ES[value] ?? value
}

const ORIENTATION_ES: Record<string, string> = {
  'North': 'Norte', 'South': 'Sur', 'East': 'Este', 'West': 'Oeste',
  'North-East': 'Noreste', 'North-West': 'Noroeste',
  'South-East': 'Sureste', 'South-West': 'Suroeste',
}

export function translateOrientation(value: string | undefined | null): string {
  if (!value) return ''
  return ORIENTATION_ES[value] ?? value
}

const DISPOSITION_ES: Record<string, string> = {
  'Front': 'Frente', 'Internal': 'Interno', 'BackFront': 'Contrafrente',
}

export function translateDisposition(value: string | undefined | null): string {
  if (!value) return ''
  return DISPOSITION_ES[value] ?? value
}

const SITUATION_ES: Record<string, string> = {
  'Tenant': 'Inquilino', 'Empty': 'Vacío', 'In use': 'En uso',
  'Construction company': 'Constructora', '---': '',
}

export function translateSituation(value: string | undefined | null): string {
  if (!value || value === '---') return ''
  return SITUATION_ES[value] ?? value
}

const TAG_ES: Record<string, string> = {
  // Servicios
  'Water': 'Agua corriente', 'Drinking Water': 'Agua potable',
  'Sewage': 'Cloacas', 'Natural Gas': 'Gas natural',
  'Electricity': 'Electricidad', 'Underground electricity': 'Electricidad subterránea',
  'Trifasic energy': 'Energía trifásica', 'Internet': 'Internet',
  'WiFi': 'WiFi', 'Cable': 'Cable', 'Cable TV building': 'Cable en edificio',
  'Phone': 'Teléfono', 'Pavement': 'Pavimento',
  'Public lighting': 'Iluminación pública',
  'Rainwater drainage': 'Desagüe pluvial',
  'Gas Storage': 'Almacenamiento de gas', 'Gas burners': 'Calefones a gas',

  // Seguridad
  '24 Hour Security': 'Seguridad 24hs', '24 hr reception': 'Recepción 24hs',
  'Security': 'Seguridad', 'Security Guard': 'Guardia de seguridad',
  'Entrance Security': 'Seguridad en acceso', 'Alarm': 'Alarma',
  'Video Cameras': 'Cámaras de video',

  // Amenities
  'Pool': 'Pileta', 'Gym': 'Gimnasio', 'SUM': 'SUM',
  'Sauna': 'Sauna', 'Jacuzzi': 'Jacuzzi', 'Solarium': 'Solarium',
  'Soccer Field': 'Cancha de fútbol', 'Sport center': 'Centro deportivo',
  'Game room': 'Sala de juegos', 'Recreational area': 'Área recreativa',
  'Amenities': 'Amenities', 'Deck': 'Deck',

  // Espacios
  'Barbecue': 'Parrilla', 'Barbecue area': 'Área de parrilla',
  'Covered BBQ': 'Quincho cubierto', 'Individual grill in the apartment': 'Parrilla individual',
  'Garden': 'Jardín', 'Backyard': 'Patio', 'Terrace': 'Terraza',
  'Balcony': 'Balcón', 'Balcony terrace': 'Balcón terraza',
  'Gallery': 'Galería', 'Attic': 'Altillo', 'Hall': 'Hall',
  'Landing': 'Descanso', 'Storage room': 'Baulera',
  'Laundry': 'Lavadero', 'Laundry room': 'Lavadero',
  'Public Laundry': 'Lavadero público',

  // Cocina y baño
  'Kitchen': 'Cocina', 'Kitchenette': 'Kitchenette',
  'Diary dining': 'Comedor diario', 'Dining lounge': 'Living comedor',
  'Toilette': 'Toilette', 'Service bathroom': 'Baño de servicio',

  // Dormitorios
  'Dresser': 'Vestidor', 'Fitted Wardrobes': 'Placard',
  'Independent Studio': 'Estudio independiente', 'Office': 'Escritorio',

  // Calefacción y climatización
  'Heating': 'Calefacción', 'Central Heating': 'Calefacción central',
  'Gas heating': 'Calefacción a gas', 'Split heating': 'Split',
  'Radiator heating': 'Calefacción por radiadores',
  'Individual Air conditioner': 'Aire acondicionado',
  'Pre-installed Air-Conditioning': 'Preinstalación de A/C',
  'Fireplace': 'Hogar a leña',

  // Construcción
  'Aluminium Carpentry': 'Carpintería de aluminio',
  'Slab roof': 'Techo de losa', 'Wood Flooring': 'Piso de madera',
  'Blinds': 'Persianas', 'Sliding Door': 'Puerta corrediza',
  'Furniture': 'Amoblado',

  // Estacionamiento
  'Fixed garage': 'Cochera fija',
  'Garage attendants': 'Encargado de cochera',

  // Edificio
  'Lift': 'Ascensor', 'Superintendent': 'Encargado',
  'Generator': 'Grupo electrógeno',
  'Satellite TV': 'TV Satelital',

  // Varios
  'Luminous': 'Luminoso', 'Pets allowed': 'Acepta mascotas',
  'Good Rental Potential': 'Buena rentabilidad',
  'Immediate deed': 'Escritura inmediata',
  'Under Construction': 'En construcción',
  'Automatic watering': 'Riego automático',
  'Biodigesters': 'Biodigestores',
  'Private urbanization': 'Urbanización privada',
  'Exchange': 'Permuta',
  'Internal Land': 'Lote interno',
  'Subdivisible land': 'Lote subdivisible',
  'Work able': 'Apto profesional',
  'Accessibility With Reduced Mobility': 'Accesibilidad para movilidad reducida',
  'Temporary rent': 'Alquiler temporal',

  // Estilo
  'Modern Style': 'Estilo moderno',
  'Classic Style': 'Estilo clásico',
  'Colonial Style': 'Estilo colonial',

  // Accesos
  'Electric Gates': 'Portones eléctricos',
  'Paved Street': 'Pavimento',
  'Air Conditioning': 'Aire acondicionado',
  'Swimming Pool': 'Piscina',
  'Parking': 'Estacionamiento',
  'Storage': 'Baulera',
  'Playground': 'Área de juegos',
  'Lobby': 'Lobby',
  'Elevator': 'Ascensor',

  // Etiquetas ya en español (pass-through)
  'Financed': 'Financiado',
  'Quiet Location': 'Ubicación tranquila',
  'Direct sale': 'Venta directa',

  // Faltantes que venían crudos en inglés
  'General radiant floor heating': 'Losa radiante',
  'Radiant floor heating': 'Losa radiante',
  'Radiant floor': 'Losa radiante',
  'Optical fiber': 'Fibra óptica',
  'Fiber optic': 'Fibra óptica',
  'Fiber Optic': 'Fibra óptica',
  'Club house': 'Club house',
  'Clubhouse': 'Club house',
  'Paddle court': 'Cancha de pádel',
  'Padel court': 'Cancha de pádel',
  'Tennis court': 'Cancha de tenis',
  'Private security': 'Seguridad privada',
}

export function translateTag(name: string): string {
  return TAG_ES[name] ?? name
}

// ─── Categorización de tags para la ficha ────────────────────────────────────
// La ficha agrupa los tags en categorías claras en vez de mezclar todo. Un tag
// que no esté acá NO se muestra (evita inglés crudo y "varios" sin sentido).
export type TagCategoria = 'servicios' | 'amenities' | 'ambientes' | 'confort'

const TAG_CAT: Record<string, TagCategoria> = {
  // Servicios (infraestructura)
  'Water': 'servicios', 'Drinking Water': 'servicios', 'Sewage': 'servicios',
  'Natural Gas': 'servicios', 'Electricity': 'servicios', 'Underground electricity': 'servicios',
  'Trifasic energy': 'servicios', 'Internet': 'servicios', 'WiFi': 'servicios',
  'Cable': 'servicios', 'Cable TV building': 'servicios', 'Satellite TV': 'servicios',
  'Phone': 'servicios', 'Pavement': 'servicios', 'Paved Street': 'servicios',
  'Public lighting': 'servicios', 'Rainwater drainage': 'servicios',
  'Gas Storage': 'servicios', 'Gas burners': 'servicios', 'Biodigesters': 'servicios',
  'Generator': 'servicios', 'Automatic watering': 'servicios',
  'Optical fiber': 'servicios', 'Fiber optic': 'servicios', 'Fiber Optic': 'servicios',
  // Seguridad (dentro de Amenities)
  '24 Hour Security': 'amenities', '24 hr reception': 'amenities', 'Security': 'amenities',
  'Security Guard': 'amenities', 'Entrance Security': 'amenities', 'Alarm': 'amenities',
  'Video Cameras': 'amenities', 'Electric Gates': 'amenities', 'Private security': 'amenities',
  // Amenities (barrio/edificio)
  'Pool': 'amenities', 'Swimming Pool': 'amenities', 'Gym': 'amenities', 'SUM': 'amenities',
  'Sauna': 'amenities', 'Jacuzzi': 'amenities', 'Solarium': 'amenities',
  'Soccer Field': 'amenities', 'Sport center': 'amenities', 'Game room': 'amenities',
  'Recreational area': 'amenities', 'Amenities': 'amenities', 'Deck': 'amenities',
  'Playground': 'amenities', 'Lift': 'amenities', 'Elevator': 'amenities', 'Lobby': 'amenities',
  'Club house': 'amenities', 'Clubhouse': 'amenities', 'Paddle court': 'amenities',
  'Padel court': 'amenities', 'Tennis court': 'amenities',
  // Ambientes y espacios (de la propiedad)
  'Barbecue': 'ambientes', 'Barbecue area': 'ambientes', 'Covered BBQ': 'ambientes',
  'Individual grill in the apartment': 'ambientes', 'Garden': 'ambientes', 'Backyard': 'ambientes',
  'Terrace': 'ambientes', 'Balcony': 'ambientes', 'Balcony terrace': 'ambientes',
  'Gallery': 'ambientes', 'Attic': 'ambientes', 'Hall': 'ambientes', 'Landing': 'ambientes',
  'Storage room': 'ambientes', 'Storage': 'ambientes', 'Laundry': 'ambientes',
  'Laundry room': 'ambientes', 'Public Laundry': 'ambientes', 'Kitchen': 'ambientes',
  'Kitchenette': 'ambientes', 'Diary dining': 'ambientes', 'Dining lounge': 'ambientes',
  'Toilette': 'ambientes', 'Service bathroom': 'ambientes', 'Dresser': 'ambientes',
  'Fitted Wardrobes': 'ambientes', 'Independent Studio': 'ambientes', 'Office': 'ambientes',
  'Fixed garage': 'ambientes', 'Garage attendants': 'ambientes', 'Parking': 'ambientes',
  // Confort y climatización
  'Heating': 'confort', 'Central Heating': 'confort', 'Gas heating': 'confort',
  'Split heating': 'confort', 'Radiator heating': 'confort', 'Individual Air conditioner': 'confort',
  'Pre-installed Air-Conditioning': 'confort', 'Air Conditioning': 'confort', 'Fireplace': 'confort',
  'Luminous': 'confort', 'General radiant floor heating': 'confort',
  'Radiant floor heating': 'confort', 'Radiant floor': 'confort',
}

const CAT_ORDEN: { cat: TagCategoria; label: string }[] = [
  { cat: 'servicios', label: 'Servicios' },
  { cat: 'amenities', label: 'Amenities y seguridad' },
  { cat: 'ambientes', label: 'Ambientes y espacios' },
  { cat: 'confort', label: 'Confort y climatización' },
]

/**
 * Agrupa los tags de una propiedad en las categorías de la ficha. Traduce,
 * deduplica (varios tags mapean al mismo label, ej. Laundry/Laundry room →
 * Lavadero) y descarta los que no tengan categoría (misc / inglés desconocido).
 * Devuelve solo las categorías con items, en orden.
 */
export function agruparTags(tags: { name: string }[]): { cat: TagCategoria; label: string; items: string[] }[] {
  const porCat = new Map<TagCategoria, Set<string>>()
  for (const t of tags) {
    const cat = TAG_CAT[t.name]
    if (!cat) continue
    if (!porCat.has(cat)) porCat.set(cat, new Set())
    porCat.get(cat)!.add(translateTag(t.name))
  }
  return CAT_ORDEN
    .filter((c) => porCat.has(c.cat))
    .map((c) => ({ cat: c.cat, label: c.label, items: Array.from(porCat.get(c.cat)!) }))
}

// Texto genérico que Tokko pone como footer/default en todas las propiedades
const BOILERPLATE = [
  'conocé el valor real de tu propiedad',
  'solicitalo y te lo entregamos en 24',
];

// Devuelve la descripción limpia (texto plano, sin HTML, sin boilerplate)
export function getDescription(
  property: Partial<Pick<TokkoProperty, 'description' | 'description_only' | 'rich_description'>>,
): string {
  const raw = property.description || property.description_only || property.rich_description || '';
  // Muchas descripciones vienen como HTML (<p>, <div>, <br>, <li>). Eliminar los
  // tags a secas dejaba TODO pegado en un bloque denso: primero convertimos los
  // cierres de bloque y saltos a \n (y los <li> a viñeta) para conservar la
  // estructura, después removemos los tags restantes y decodificamos entidades.
  let clean = raw
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '\n• ')
    .replace(/<\s*(p|div|h[1-6])[^>]*>/gi, '\n')
    .replace(/<\/\s*(p|div|li|h[1-6]|ul|ol|tr|table|section|header)\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!clean) return '';

  // Strip the explicit footer field if Tokko sent it appended.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const footer = (property as any).footer;
  if (typeof footer === 'string' && footer.trim()) {
    const footerClean = footer.replace(/<[^>]*>/g, '').trim();
    if (footerClean && clean.includes(footerClean)) {
      clean = clean.replace(footerClean, '').trim();
    }
  }

  // Tokko appends a boilerplate sales pitch at the bottom of every description.
  // Cut it from the first occurrence of any boilerplate phrase to the end —
  // earlier logic dropped the entire field when both phrases were present, which
  // wiped out real content above the footer.
  const lower = clean.toLowerCase();
  let cutIndex = -1;
  for (const phrase of BOILERPLATE) {
    const idx = lower.indexOf(phrase);
    if (idx !== -1 && (cutIndex === -1 || idx < cutIndex)) cutIndex = idx;
  }
  if (cutIndex !== -1) clean = clean.slice(0, cutIndex).trim();

  return clean;
}

// --- API calls ---

// ─── Puente Hilo (flag DATA_SOURCE=hilo) — lee de Hilo en vez de Tokko ───────
// Misma forma (TokkoProperty) y misma caché. El sitio no cambia: getProperties /
// getPropertyById delegan acá cuando el flag está en 'hilo'. Reversible al toque.
function isHiloSource(): boolean {
  return (process.env.DATA_SOURCE || '').toLowerCase() === 'hilo';
}
const HILO_BASE = process.env.HILO_FEED_URL || 'https://meethilo.com';

// ─── Tags del Data Cache ─────────────────────────────────────────────────────
// 'tokko-properties' es el tag del LISTADO: cae con cada edición en HILO
// (/api/revalidate) para que home, listado y landings muestren el cambio al
// instante. El DETALLE de una propiedad ya no lo lleva: antes sí, y cada
// edición de UNA propiedad invalidaba las ~265 fichas juntas — la siguiente
// visita a cada una esperaba la regeneración (~1,7 s en vez de ~0,3 s).
// Ahora una ficha cae solo con su propio tag `tokko-property-{id}` (HILO manda
// el id en cada edición) o con CACHE_TAG_DETALLE, que usan los refrescos manuales
// "de todo" (panel de agentes / admin).
export const CACHE_TAG_LISTA = 'tokko-properties';
export const CACHE_TAG_DETALLE = 'tokko-property-detail';
// Listado en una entrada de cache aparte, para lo que la FICHA deriva de las
// demás propiedades (título único, banner del edificio). Se renueva sola cada
// hora; no cae con cada edición.
export const CACHE_TAG_LISTA_ESTABLE = 'tokko-properties-estable';
export const cacheTagPropiedad = (id: number | string) => `tokko-property-${id}`;

export async function getPropertyCount(): Promise<number> {
  if (isHiloSource()) {
    const res = await fetch(`${HILO_BASE}/api/public/propiedades?limit=1`, {
      next: { revalidate: 3600, tags: ['tokko-properties'] },
    });
    if (!res.ok) throw new Error(`Hilo feed error: ${res.status} ${res.statusText}`);
    const data = (await res.json()) as TokkoListResponse;
    return data.meta?.total_count ?? data.objects?.length ?? 0;
  }

  const url = new URL(`${BASE_URL}/property/`);
  url.searchParams.set('key', getApiKey());
  url.searchParams.set('format', 'json');
  url.searchParams.set('lang', 'es');
  url.searchParams.set('limit', '1');
  url.searchParams.set('offset', '0');

  const res = await fetch(url.toString(), {
    next: { revalidate: 3600, tags: ['tokko-properties'] },
  });
  if (!res.ok) throw new Error(`Tokko API error: ${res.status} ${res.statusText}`);
  const data = (await res.json()) as TokkoListResponse;
  return data.meta?.total_count ?? data.objects?.length ?? 0;
}

async function hiloGetPropertyById(id: number): Promise<TokkoProperty> {
  const res = await fetch(`${HILO_BASE}/api/public/propiedades/${id}`, {
    next: { revalidate: 3600, tags: [CACHE_TAG_DETALLE, cacheTagPropiedad(id)] },
  });
  if (res.status === 404) throw new Error(`Property ${id} not found`);
  if (!res.ok) throw new Error(`Hilo feed error: ${res.status} ${res.statusText}`);
  return ocultarPrecioOportunidad((await res.json()) as TokkoProperty);
}

// El feed de lista completo pesa ~1,6 MB (309 propiedades, oct-2026) y el Data
// Cache guarda el cuerpo en base64 (+33 %): pasaba los 2 MB ("items over 2MB can
// not be cached") y CADA visita al listado le volvía a pedir todo a HILO (48
// veces en una hora; ~1,2 s antes de la primera tarjeta). Se pide en páginas de
// FEED_PAGINA, cada una su propia entrada de cache con las mismas tags, así que
// la revalidación por tag las tira juntas. Las primeras FEED_INICIALES van en
// paralelo (un solo viaje para el que llega después de una edición); más
// páginas solo si el feed las tiene.
const FEED_PAGINA = 100;
const FEED_INICIALES = 4;
const FEED_TOPE = 1000;

/** El feed de lista completo de HILO, pedido en páginas que entran en el Data
 *  Cache. `next`/`headers` van iguales a cada página (ver hiloGetProperties). */
export async function hiloFeedCompleto(
  next: { revalidate: number; tags: string[] },
  headers?: Record<string, string>,
): Promise<TokkoListResponse> {
  const pedir = async (offset: number): Promise<TokkoListResponse> => {
    const res = await fetch(`${HILO_BASE}/api/public/propiedades?limit=${FEED_PAGINA}&offset=${offset}`, { headers, next });
    if (!res.ok) throw new Error(`Hilo feed error: ${res.status} ${res.statusText}`);
    return (await res.json()) as TokkoListResponse;
  };
  const offsetsDe = (desde: number, hasta: number) =>
    Array.from({ length: Math.max(0, Math.ceil((hasta - desde) / FEED_PAGINA)) }, (_, i) => desde + i * FEED_PAGINA);
  const iniciales = await Promise.all(offsetsDe(0, FEED_INICIALES * FEED_PAGINA).map(pedir));
  const total = iniciales[0].meta?.total_count ?? 0;
  if (total > FEED_TOPE) console.warn(`[hilo] feed de ${total} propiedades: se leen las primeras ${FEED_TOPE} — subir FEED_TOPE`);
  const paginas = [...iniciales, ...(await Promise.all(offsetsDe(FEED_INICIALES * FEED_PAGINA, Math.min(total, FEED_TOPE)).map(pedir)))];
  // HILO ordena por última edición: si dos páginas salen de momentos distintos
  // (cada una vence por su cuenta), una propiedad puede venir dos veces (se
  // descarta) o quedar en el borde y faltar. Si las cuentas no cierran, esta
  // visita lee el feed entero como antes (no entra en cache, pero nunca falta nada).
  const vistas = new Set<number>();
  const objects: TokkoProperty[] = [];
  for (const o of paginas.flatMap((p) => p.objects ?? [])) {
    if (vistas.has(o.id)) continue;
    vistas.add(o.id);
    objects.push(o);
  }
  const coherente = paginas.every((p) => (p.meta?.total_count ?? total) === total) && objects.length >= Math.min(total, FEED_TOPE);
  if (!coherente) {
    console.warn(`[hilo] feed por páginas descuadrado (${objects.length} de ${total}): leo el feed entero`);
    const res = await fetch(`${HILO_BASE}/api/public/propiedades?limit=${FEED_TOPE}`, { headers, next });
    if (!res.ok) throw new Error(`Hilo feed error: ${res.status} ${res.statusText}`);
    return (await res.json()) as TokkoListResponse;
  }
  return { meta: { limit: objects.length, offset: 0, total_count: objects.length, next: null, previous: null }, objects };
}

async function hiloGetProperties(params?: {
  operation?: TokkoOperation['operation_type'];
  typeId?: number;
  limit?: number;
  offset?: number;
  fetchAll?: boolean;
}, estable = false): Promise<TokkoListResponse> {
  // El feed HILO no filtra server-side, así que SIEMPRE traemos el feed completo
  // (las mismas entradas de cache, por páginas, para todos los callers) y filtramos +
  // paginamos acá. Ignoramos fetchAll para el fetch upstream: filtrar/paginar
  // sobre un subconjunto truncado daría total_count mentiroso y perdería
  // propiedades (p.ej. filtrar Rent sobre los primeros 50 del feed).
  // `estable`: mismo feed, otra entrada del Data Cache (el header entra en la
  // clave de cache de Next; el feed lo ignora) con un tag que no cae en cada
  // edición. Ver CACHE_TAG_LISTA_ESTABLE.
  const data = estable
    ? await hiloFeedCompleto({ revalidate: 3600, tags: [CACHE_TAG_LISTA_ESTABLE] }, { 'x-si-cache': 'estable' })
    : // 5 min y no 1 h: HILO guarda su catálogo 60 s en memoria sin limpiarlo al
      // editar, así que la recarga que dispara /api/revalidate puede traer el de
      // antes de la edición; con 300 s se corrige solo (y nadie espera: se sirve
      // lo guardado mientras se refresca).
      await hiloFeedCompleto({ revalidate: 300, tags: [CACHE_TAG_LISTA] });
  let objects = data.objects ?? [];
  // El filtrado por operación/tipo lo hacemos acá (tenemos los ids de Tokko en type.id).
  if (params?.operation) {
    objects = objects.filter((o) => (o.operations || []).some((op) => op.operation_type === params.operation));
  }
  if (params?.typeId) {
    objects = objects.filter((o) => o.type?.id === params.typeId);
  }
  const total = objects.length;
  const offset = params?.offset ?? 0;
  const limit = params?.limit ?? total;
  return {
    meta: { limit, offset, total_count: total, next: null, previous: null },
    // Fotos con URL fija (/fotos/…) en TODAS las listas: tarjetas, landings,
    // home, Similares, mapa, kiosco. Ver lib/fotos-fijas.ts.
    objects: objects.slice(offset, offset + limit).map((o) => conFotosFijas(ocultarPrecioOportunidad(o))),
  };
}

/**
 * El listado completo desde una entrada de cache que NO se invalida con cada
 * edición en HILO (se renueva sola cada hora). Es para lo que una ficha deriva
 * de las OTRAS propiedades: si usara getProperties(), la ficha quedaría atada
 * al tag del listado y cada edición de cualquier propiedad la regeneraría.
 * Para listados que tienen que mostrar el cambio al instante: getProperties().
 */
export async function getPropertiesEstable(): Promise<TokkoListResponse> {
  if (isHiloSource()) return hiloGetProperties(undefined, true);
  return getProperties();
}

/**
 * Las que vendimos NOSOTROS (HILO decide: no entran las que vendió un colega o
 * el dueño), sin precios. Para dejar la placa "Vendida" donde estaba la tarjeta
 * (Barrios privados, David 22-oct-2026). Mismo tag que el listado: cae con cada
 * cambio de estado en HILO, así la placa aparece en cuanto se marca la venta.
 * Nunca tira: si el feed falla, no hay placas y el resto sigue.
 */
export async function getPropiedadesVendidas(): Promise<TokkoProperty[]> {
  if (!isHiloSource()) return [];
  try {
    const res = await fetch(`${HILO_BASE}/api/public/propiedades/vendidas`, {
      next: { revalidate: 3600, tags: [CACHE_TAG_LISTA] },
    });
    if (!res.ok) throw new Error(`Hilo vendidas: ${res.status} ${res.statusText}`);
    const data = (await res.json()) as { objects?: TokkoProperty[] };
    // Sin conFotosFijas: /fotos/<id>/… busca la foto entre las PUBLICADAS y una
    // vendida ya no está (404). Va la copia de R2 si la hay; si no, la firmada
    // de HILO, que dura semanas.
    return (data.objects ?? []).map((o) => ({
      ...o,
      photos: (o.photos ?? []).map((f) => (esFotoR2(f.r2) ? { ...f, image: f.r2 } : f)),
    }));
  } catch (err) {
    console.warn('[hilo] vendidas no disponibles:', err instanceof Error ? err.message : err);
    return [];
  }
}

export async function getProperties(params?: {
  operation?: TokkoOperation['operation_type'];
  typeId?: number;
  limit?: number;
  offset?: number;
  fetchAll?: boolean;
}): Promise<TokkoListResponse> {
  if (isHiloSource()) return hiloGetProperties(params);

  const fetchPage = async (limit: number, offset: number): Promise<TokkoListResponse> => {
    const url = new URL(`${BASE_URL}/property/`);
    url.searchParams.set('key', getApiKey());
    url.searchParams.set('format', 'json');
    url.searchParams.set('lang', 'es');
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('offset', String(offset));

    if (params?.operation) {
      const opId = params.operation === 'Sale' ? 1 : params.operation === 'Rent' ? 2 : 3;
      url.searchParams.set('operation_types', `[${opId}]`);
    }

    if (params?.typeId) {
      url.searchParams.set('property_types', `[${params.typeId}]`);
    }

    // Retry transient failures (403/429/5xx) — Tokko rate-limits cold renders.
    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url.toString(), {
          next: { revalidate: 3600, tags: ['tokko-properties'] },
        });
        if (!res.ok) {
          lastErr = new Error(`Tokko API error: ${res.status} ${res.statusText}`);
          if (attempt < 2) { await new Promise(r => setTimeout(r, 500 * (attempt + 1))); continue; }
          throw lastErr;
        }
        return (await res.json()) as TokkoListResponse;
      } catch (e) {
        lastErr = e;
        if (attempt < 2) { await new Promise(r => setTimeout(r, 500 * (attempt + 1))); continue; }
        throw e;
      }
    }
    throw lastErr ?? new Error('Tokko API: unreachable');
  };

  // Next Data Cache rechaza items >2MB. Con limit=100 Tokko supera ese tamaño
  // en varias cuentas; 50 mantiene cada página cacheable y evita cold renders
  // lentos con warnings de "items over 2MB can not be cached".
  const initialLimit = Math.min(params?.limit ?? 50, 50);
  const initialOffset = params?.offset ?? 0;

  const firstPage = await fetchPage(initialLimit, initialOffset);
  const totalCount = firstPage.meta.total_count;
  const fetchedCount = firstPage.objects.length;

  // TODO: add integration test — getProperties() sin params debe traer total_count completo (>100)
  const shouldFetchAll = params?.fetchAll !== false;
  if (shouldFetchAll && fetchedCount < totalCount) {
    const remainingPages = Math.ceil((totalCount - fetchedCount) / initialLimit);
    const promises = [];

    for (let i = 1; i <= remainingPages; i++) {
      promises.push(fetchPage(initialLimit, initialOffset + i * initialLimit));
    }

    const results = await Promise.all(promises);
    for (const result of results) {
      firstPage.objects.push(...result.objects);
    }
    // Dedup por id tras el merge de páginas. Cada página es un request HTTP
    // independiente (y en paralelo): si el orden upstream de Tokko cambia
    // entre requests (alta/baja/edición en el medio), un registro del borde
    // puede venir repetido en dos páginas. Ese dupe transitorio duplicaba la
    // ficha en el listado y el marker en el mapa (React: "two children with
    // the same key"). Nos quedamos con la primera aparición, preservando orden.
    const seenIds = new Set<number>();
    firstPage.objects = firstPage.objects.filter(o => {
      if (seenIds.has(o.id)) return false;
      seenIds.add(o.id);
      return true;
    });

    firstPage.meta.limit = totalCount;
  }

  firstPage.objects = firstPage.objects.map(ocultarPrecioOportunidad);
  return firstPage;
}

export async function getPropertyById(id: number): Promise<TokkoProperty> {
  if (isHiloSource()) return hiloGetPropertyById(id);

  const url = `${BASE_URL}/property/${id}/?key=${getApiKey()}&format=json&lang=es`;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        next: { revalidate: 3600, tags: [CACHE_TAG_DETALLE, cacheTagPropiedad(id)] },
      });

      if (res.status === 404) {
        throw new Error(`Property ${id} not found`);
      }

      if (!res.ok) {
        if (attempt < 2) { await new Promise(r => setTimeout(r, 500 * (attempt + 1))); continue; }
        throw new Error(`Tokko API error: ${res.status} ${res.statusText}`);
      }

      return ocultarPrecioOportunidad((await res.json()) as TokkoProperty);
    } catch (e) {
      if (attempt >= 2 || (e instanceof Error && e.message.includes('not found'))) throw e;
      await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
    }
  }

  throw new Error(`Tokko API failed after 3 attempts for property ${id}`);
}

export async function getFeaturedProperties(limit = 6): Promise<TokkoProperty[]> {
  const first = await getProperties({ limit: 50, offset: 0, fetchAll: false });
  let objects = first.objects ?? [];
  let starred = objects.filter((p) => p.is_starred_on_web);

  // Si la primera página no alcanza, miramos una segunda página cacheable.
  // Evita traer todo el inventario para pintar 6-8 cards en home.
  if (starred.length < limit && (first.meta?.total_count ?? 0) > objects.length) {
    const second = await getProperties({ limit: 50, offset: 50, fetchAll: false });
    objects = [...objects, ...(second.objects ?? [])];
    const seen = new Set<number>();
    objects = objects.filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
    starred = objects.filter((p) => p.is_starred_on_web);
  }

  const source = starred.length > 0 ? starred : objects;
  let featured = source.slice(0, limit);

  // Las oportunidades "Consultanos" quedan SIEMPRE en la selección, al frente.
  // Si alguna no vino en las páginas escaneadas, se busca por id (best-effort:
  // si falla el lookup, la home sale igual sin ella).
  const fijas: TokkoProperty[] = [];
  for (const id of Array.from(OPORTUNIDADES_CONSULTANOS)) {
    const enLista = objects.find((p) => p.id === id);
    if (enLista) {
      fijas.push(enLista);
    } else {
      try { fijas.push(await getPropertyById(id)); } catch {}
    }
  }
  if (fijas.length > 0) {
    const idsFijas = new Set(fijas.map((p) => p.id));
    featured = [...fijas, ...featured.filter((p) => !idsFijas.has(p.id))].slice(0, Math.max(limit, fijas.length));
  }
  return featured;
}
