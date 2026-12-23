// Plano vivo de un barrio: el loteo en grande con lo disponible marcado sobre
// su lote real. Los contornos salen del PDF del barrio (scripts/plano-vivo/generar.py);
// el stock y los precios, del mismo feed que el listado.

import { getPropiedadesByBarrio } from '@/lib/tokko/fetch-propiedades-por-barrio'
import {
  dormitoriosDe, formatPrice, generatePropertySlug, getProperties, getLotSurface, getAllPhotos, getMainPhoto, getTotalSurface, isLand,
  operacionPrincipal, priorizarOperacion, tituloVisible, translatePropertyType, type TokkoProperty,
} from '@/lib/tokko'
import { lotesDePublicacion } from './lotes'
import { dibujoDe } from './medidas'
import { getMensura, GIRO_DEL_PLANO } from './mensura'
import { recorridoHasta, type RedDeCalles } from './recorrido'
import type { Punto, PlanoBarrioVivo, ItemPlano } from './tipos'
import vidaLagoon from './datos/vida-lagoon.json'
import vidaClub from './datos/vida-club-de-campo.json'
import funesLakes from './datos/funes-lakes.json'
import vidaBarrio from './datos/vida-barrio-cerrado.json'
import vidaJardin from './datos/vida-jardin.json'
import vidaGreen from './datos/vida-green.json'
import sanSebastian from './datos/san-sebastian.json'
import aguadas from './datos/aguadas.json'
import laFinca from './datos/la-finca-1.json'
import haras from './datos/haras-de-funes.json'
import callesAguadas from './calles/aguadas.json'
import callesLakes from './calles/funes-lakes.json'
import callesHaras from './calles/haras-de-funes.json'
import callesFinca from './calles/la-finca-1.json'
import callesSanSebastian from './calles/san-sebastian.json'
import callesVida from './calles/vida-barrio-cerrado.json'
import callesClub from './calles/vida-club-de-campo.json'
import callesGreen from './calles/vida-green.json'
import callesJardin from './calles/vida-jardin.json'
import callesLagoon from './calles/vida-lagoon.json'

type Datos = { w: number; h: number; lotes: Record<string, Punto[]> }

const PLANOS: Record<string, { nombre: string; datos: Datos }> = {
  'vida-lagoon': { nombre: 'Vida Lagoon', datos: vidaLagoon as unknown as Datos },
  'vida-club-de-campo': { nombre: 'Vida Club de Campo', datos: vidaClub as unknown as Datos },
  'funes-lakes': { nombre: 'Funes Lakes', datos: funesLakes as unknown as Datos },
  'vida-barrio-cerrado': { nombre: 'Vida Barrio Cerrado', datos: vidaBarrio as unknown as Datos },
  'vida-jardin': { nombre: 'Vida Jardín', datos: vidaJardin as unknown as Datos },
  'vida-green': { nombre: 'Vida Green', datos: vidaGreen as unknown as Datos },
  'san-sebastian': { nombre: 'San Sebastián', datos: sanSebastian as unknown as Datos },
  'aguadas': { nombre: 'Aguadas', datos: aguadas as unknown as Datos },
  'la-finca-1': { nombre: 'La Finca 1', datos: laFinca as unknown as Datos },
  'haras-de-funes': { nombre: 'Haras de Funes', datos: haras as unknown as Datos },
}

/** Barrios con el recorrido desde el ingreso (scripts/plano-vivo/calles.py). */
const CALLES = {
  aguadas: callesAguadas,
  'funes-lakes': callesLakes,
  'haras-de-funes': callesHaras,
  'la-finca-1': callesFinca,
  'san-sebastian': callesSanSebastian,
  'vida-barrio-cerrado': callesVida,
  'vida-club-de-campo': callesClub,
  'vida-green': callesGreen,
  'vida-jardin': callesJardin,
  'vida-lagoon': callesLagoon,
} as unknown as Record<string, RedDeCalles>

export const BARRIOS_CON_PLANO_VIVO = Object.keys(PLANOS)

export function tienePlanoVivo(slug: string): boolean {
  return slug in PLANOS
}

const m2 = (n: number) => `${Math.round(n).toLocaleString('es-AR')} m²`

function centro(p: Punto[]): Punto {
  // Centro de masa del polígono (el promedio de vértices se corre en los lotes irregulares).
  let a = 0, x = 0, y = 0
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length]
    const c = x0 * y1 - x1 * y0
    a += c; x += (x0 + x1) * c; y += (y0 + y1) * c
  }
  return a ? [x / (3 * a), y / (3 * a)] : p[0]
}

/** Avisos de varios lotes cuyo precio y superficie son de CADA UNO. En el resto no se afirma. */
const CADA_UNO = new Set([7817894, 8103576, 8103412])

function aItem(p: TokkoProperty, datos: Datos): ItemPlano {
  const lotes = lotesDePublicacion(p.id, [p.publication_title, p.fake_address, p.address], (l) => l in datos.lotes)
  const contornos = lotes.map((l) => datos.lotes[l])
  const centros = contornos.map(centro)
  const esLote = isLand(p)
  const varios = lotes.length > 1
  const sup = esLote ? getLotSurface(p) ?? getTotalSurface(p) : getTotalSurface(p)
  const dorm = esLote ? 0 : dormitoriosDe(p)
  const precio = formatPrice(p)
  const cargado = p.web_price === false ? null : operacionPrincipal(p)?.prices?.[0]
  const monto = cargado && cargado.price > 0 ? cargado : null
  const cadaUno = varios && CADA_UNO.has(p.id) ? ' c/u' : ''
  const numero = lotes.map((l) => l.replace('-', '')).join(' y ')
  const tipo = translatePropertyType(p.type?.name)
  return {
    id: p.id,
    esLote,
    lotes,
    // La casa no muestra el número de lote: el aviso no lo publica.
    nombre: esLote ? (numero ? `${varios ? 'Lotes' : 'Lote'} ${numero}` : 'Lote') : dorm ? `${tipo} · ${dorm} dorm.` : tipo,
    titulo: tituloVisible(p),
    superficie: sup ? `${m2(sup)}${cadaUno}` : null,
    m2: sup ?? null,
    precio: `${precio}${monto ? cadaUno : ''}`,
    monto: monto?.price ?? null,
    moneda: monto?.currency ?? null,
    // El plano con el lote marcado ya es la pantalla: acá va una foto del lugar.
    foto: getAllPhotos(p).find((u) => !/\/plano-(lote|barrio)-/.test(u)) ?? getMainPhoto(p),
    href: `/propiedades/${generatePropertySlug(p)}`,
    contornos,
    centro: centros.length
      ? [centros.reduce((s, c) => s + c[0], 0) / centros.length, centros.reduce((s, c) => s + c[1], 0) / centros.length]
      : null,
    dibujo: null,
    recorrido: null,
  }
}

export async function getPlanoVivo(slug: string): Promise<PlanoBarrioVivo | null> {
  const plano = PLANOS[slug]
  if (!plano) return null
  const { properties } = await getPropiedadesByBarrio(slug)
  // Sin NINGUNA propiedad en todo el sitio, el feed está caído: al fallar, la
  // página conserva la última versión buena en vez de decir que no hay nada.
  // (En el build no hay versión anterior: ahí no se corta el deploy.)
  if (!properties.length && process.env.NEXT_PHASE !== 'phase-production-build') {
    const todo = await getProperties({ limit: 1000 })
    if (!todo.objects?.length) throw new Error('[plano-vivo] feed sin propiedades')
  }
  const items = properties
    .filter((p) => p.operations?.some((o) => o.operation_type === 'Sale'))
    .map((p) => aItem(priorizarOperacion(p, 'Sale'), plano.datos))
    .sort((a, b) => (a.monto ?? Infinity) - (b.monto ?? Infinity))
  const mensura = await getMensura(slug, items.filter((i) => i.esLote).flatMap((i) => i.lotes))
  for (const i of items) if (i.esLote) i.dibujo = dibujoDe(i.lotes, i.m2, mensura, GIRO_DEL_PLANO[slug])
  const calles = CALLES[slug]
  if (calles) for (const i of items) {
    const frentes = i.dibujo?.unidades.flatMap((u) => u.lados.filter((l) => l.frente)) ?? []
    // En esquina hay dos frentes: se entra por la calle más cercana.
    if (i.centro) i.recorrido = recorridoHasta(calles, i.centro, i.contornos, i.dibujo && !i.dibujo.esquina ? frentes[0]?.normal ?? null : null)
  }
  return {
    slug,
    nombre: plano.nombre,
    alto: plano.datos.h,
    imagen: `/planos-vivos/${slug}.webp`,
    imagenChica: `/planos-vivos/${slug}-chico.webp`,
    items,
  }
}
