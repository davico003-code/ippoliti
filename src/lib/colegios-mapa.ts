import { COLEGIOS_FUNES, NIVEL_LABEL, type Colegio } from '@/data/colegios-funes'
import { haversineDistance } from '@/lib/geo'

/** "Cerca de un colegio" = 2 km en línea recta: Funes se recorre en auto. */
export const RADIO_COLEGIO_KM = 2

export interface PuntoColegio {
  id: string
  lat: number
  lng: number
  colegios: Colegio[]
}

export const nombreDe = (p: PuntoColegio) => p.colegios.map(c => c.nombre).join(' y ')

const COMPARTEN_PREDIO_KM = 0.1

/**
 * Un punto por predio: el Jardín 362 y la Escuela Favaloro están pegados y a
 * cualquier zoom un pin tapaba al otro. Comparten pin y el globo nombra a los dos.
 */
export function puntosDeColegios(colegios: Colegio[] = COLEGIOS_FUNES): PuntoColegio[] {
  const puntos: PuntoColegio[] = []
  for (const c of colegios) {
    const vecino = puntos.find(p => haversineDistance(p.lat, p.lng, c.lat, c.lng) <= COMPARTEN_PREDIO_KM)
    if (vecino) vecino.colegios.push(c)
    else puntos.push({ id: c.id, lat: c.lat, lng: c.lng, colegios: [c] })
  }
  return puntos
}

/** "Privado · Jardín, primaria y secundaria" */
export function resumenColegio(c: Pick<Colegio, 'gestion' | 'niveles'>): string {
  const n = c.niveles.map((x, i) => (i ? NIVEL_LABEL[x].toLowerCase() : NIVEL_LABEL[x]))
  const niveles = n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}` : n[0]
  return `${c.gestion === 'privado' ? 'Privado' : 'Público'} · ${niveles}`
}

/** El botón solo aparece si lo que se está mirando cae cerca de algún colegio. */
export function hayColegiosCerca(propiedades: { geo_lat?: string | null; geo_long?: string | null }[]): boolean {
  return propiedades.some(p => {
    const lat = parseFloat(p.geo_lat ?? '')
    const lng = parseFloat(p.geo_long ?? '')
    return COLEGIOS_FUNES.some(c => haversineDistance(c.lat, c.lng, lat, lng) <= RADIO_COLEGIO_KM)
  })
}
