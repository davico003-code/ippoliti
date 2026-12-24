'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import PropiedadCardGrid from '@/components/PropiedadCardGrid'
import { CasillaSeguimiento } from '@/components/TandaSeguimiento'
import { direccionDelEdificio, precioPublicado, rango } from '@/lib/agrupar-unidades'
import {
  type TokkoProperty,
  formatPrice,
  generatePropertySlug,
  getTotalSurface,
  isMonoambiente,
} from '@/lib/tokko'
import { marcarSalidaDelListado } from '@/lib/volver-listado'

const RALEWAY = "var(--font-raleway, 'Raleway'), system-ui, sans-serif"
const POPPINS = "var(--font-poppins, 'Poppins'), system-ui, sans-serif"

// Edificios que la persona ya abrió: al volver de una ficha siguen abiertos, así
// la lista mide lo mismo y el scroll cae donde estaba.
const abiertos = new Set<number>()

const dormitorios = (p: TokkoProperty) => (isMonoambiente(p) ? 0 : p.suite_amount || p.room_amount || 0)

function tipologia(p: TokkoProperty) {
  if (isMonoambiente(p)) return 'Monoambiente'
  const d = dormitorios(p)
  return d ? `${d} dorm` : 'Departamento'
}

/** Una tarjeta para varias unidades del mismo edificio: se toca y se despliegan. */
export default function TarjetaEdificio({
  unidades, selectedId, onHover, onUnidad, variant = 'desktop', priority, diferirFoto, distanceKm,
}: {
  /** De menor a mayor precio (agruparUnidades). */
  unidades: TokkoProperty[]
  selectedId: number | null
  onHover?: (id: number | null) => void
  /** Compu: abre el panel. Sin esto (celu), cada unidad navega a su ficha. */
  onUnidad?: (p: TokkoProperty) => void
  variant?: 'desktop' | 'mobile'
  priority?: boolean
  diferirFoto?: boolean
  distanceKm?: number | null
}) {
  const principal = unidades[0]
  const [abiertoPorToque, setAbierto] = useState(() => abiertos.has(principal.id))
  // Tocaron una de estas unidades en el mapa: la lista se abre sola.
  const elegida = unidades.some(u => u.id === selectedId)
  const [cerradaEn, setCerradaEn] = useState<number | null>(null)
  const abierto = abiertoPorToque || (elegida && cerradaEn !== selectedId)
  const listaId = useId()

  const alternar = () => {
    const sigue = !abierto
    if (sigue) abiertos.add(principal.id)
    else abiertos.delete(principal.id)
    setAbierto(sigue)
    setCerradaEn(sigue ? null : selectedId)
  }

  const dorms = unidades.map(dormitorios)
  const conDorm = rango(dorms, true)
  const hayMono = unidades.some(isMonoambiente)
  const m2 = rango(unidades.map(getTotalSurface))
  const specs: { num: string; label: string }[] = []
  if (hayMono) specs.push({ num: '', label: 'Monoambiente' })
  if (conDorm) specs.push({ num: conDorm, label: ' dorm' })
  if (m2) specs.push({ num: m2, label: ' m²' })

  return (
    <div>
      <PropiedadCardGrid
        property={principal}
        isSelected={elegida}
        variant={variant}
        priority={priority}
        diferirFoto={diferirFoto}
        distanceKm={distanceKm}
        edificio={{
          cantidad: unidades.length,
          desde: precioPublicado(principal) ? formatPrice(principal) : null,
          specs,
          direccion: direccionDelEdificio(principal.fake_address || principal.address),
        }}
        onClick={e => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
          e.preventDefault()
          // Desplegar no es salir a una ficha: la lista no lo anota como salida.
          e.stopPropagation()
          alternar()
        }}
      />
      <button
        type="button"
        onClick={alternar}
        aria-expanded={abierto}
        aria-controls={listaId}
        className="flex w-full items-center justify-between"
        style={{ minHeight: 44, padding: '0 2px', fontFamily: RALEWAY, fontSize: 14, fontWeight: 700, color: 'var(--theme-accent, #17613C)' }}
      >
        {abierto ? 'Ocultar unidades' : `Ver las ${unidades.length} unidades`}
        <ChevronDown className="h-4 w-4 transition-transform motion-reduce:transition-none" style={{ transform: abierto ? 'rotate(180deg)' : undefined }} aria-hidden />
      </button>
      {/* Cerrada también está en el HTML (hidden): los buscadores siguen viendo
          el link de cada unidad. */}
      <ul id={listaId} hidden={!abierto} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {unidades.map(u => {
          const href = `/propiedades/${generatePropertySlug(u)}`
          const m = getTotalSurface(u)
          return (
            <li key={u.id} data-property-id={u.id} className="flex items-center gap-2"
              style={{ borderTop: '1px solid var(--theme-border, #ececec)' }}
              onMouseEnter={() => onHover?.(u.id)} onMouseLeave={() => onHover?.(null)}>
              <Link
                href={href}
                prefetch={false}
                onClick={e => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                  if (onUnidad) { e.preventDefault(); onUnidad(u) } else marcarSalidaDelListado(href)
                }}
                className="flex min-w-0 flex-1 items-center justify-between gap-3"
                style={{ minHeight: 48, padding: '0 2px', textDecoration: 'none', color: 'var(--theme-ink, #0a0a0a)', fontFamily: RALEWAY, fontSize: 14 }}
              >
                <span>
                  {tipologia(u)}
                  {m ? <span style={{ color: 'var(--tinta-soft)' }}> · <span style={{ fontFamily: POPPINS, fontVariantNumeric: 'tabular-nums' }}>{m.toLocaleString('es-AR')}</span> m²</span> : null}
                </span>
                <span style={{ fontFamily: POPPINS, fontWeight: 700, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{formatPrice(u)}</span>
              </Link>
              <CasillaSeguimiento propertyId={u.id} size={30} />
            </li>
          )
        })}
      </ul>
    </div>
  )
}
