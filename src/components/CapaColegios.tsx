'use client'

// Colegios de Funes sobre el mapa del buscador. Apagados de entrada: se prenden
// con el botón "Colegios". Al tocar uno, el globo ofrece las propiedades cerca.

import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { Marker, Pane, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import { trackEvent } from '@/lib/analytics'
import { nombreDe, puntosDeColegios, resumenColegio, type PuntoColegio } from '@/lib/colegios-mapa'

const AZUL = '#2B5C9E'
const RALEWAY = "var(--font-raleway, 'Raleway'),system-ui,sans-serif"
const POPPINS = "var(--font-poppins, 'Poppins'),system-ui,sans-serif"

// De lejos es un punto: con el dibujo a 26 px se amontonaban en el centro. En el
// celular van más chicos y más suaves: mandan los precios (David, 30-dic-2026).
const AZUL_SUAVE = '#7F9DC3'
const tamano = (zoom: number, celu: boolean) => {
  const n = zoom >= 15 ? 0 : zoom >= 14 ? 1 : zoom >= 13 ? 2 : 3
  return (celu ? [22, 18, 9, 7] : [30, 24, 18, 11])[n]
}

function icono(t: number, nombre: string, color: string) {
  const dibujo = t >= 18
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="${t * 0.58}" height="${t * 0.58}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`
    : ''
  // El área que responde al dedo es siempre de 36 px, aunque el punto sea chico.
  return L.divIcon({
    className: '',
    html: `<div data-colegio="${nombre.replace(/"/g, '&quot;')}" style="width:36px;height:36px;display:flex;align-items:center;justify-content:center"><div style="width:${t}px;height:${t}px;border-radius:50%;background:${color};border:${t < 12 ? 1.5 : 2}px solid #fff;box-sizing:content-box;box-shadow:0 1px 4px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center">${dibujo}</div></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  })
}

const PinColegio = memo(function PinColegio({ punto, t, color, onTocar }: {
  punto: PuntoColegio
  t: number
  color: string
  onTocar: (e: L.LeafletMouseEvent, punto: PuntoColegio) => void
}) {
  const nombre = nombreDe(punto)
  const position = useMemo<[number, number]>(() => [punto.lat, punto.lng], [punto])
  const icon = useMemo(() => icono(t, nombre, color), [t, nombre, color])
  const handlers = useMemo(() => ({ click: (e: L.LeafletMouseEvent) => onTocar(e, punto) }), [onTocar, punto])
  return <Marker position={position} icon={icon} title={nombre} alt={nombre} eventHandlers={handlers} />
})

export default function CapaColegios({ zoom, celu, activo, contar, onVerCerca }: {
  zoom: number
  celu: boolean
  /** Nombre del colegio desde el que se están viendo propiedades cerca. */
  activo?: string
  contar: (lat: number, lng: number) => number
  onVerCerca: (lat: number, lng: number, nombre: string) => void
}) {
  const map = useMap()
  const puntos = useMemo(() => puntosDeColegios(), [])
  // `vez` cambia en cada toque: así el globo vuelve a abrir aunque sea el mismo.
  const [globo, setGlobo] = useState<{ punto: PuntoColegio; vez: number } | null>(null)
  const abierto = globo?.punto
  const t = tamano(zoom, celu)

  // Si al prenderlos no hay ninguno a la vista, el mapa va a donde están.
  useEffect(() => {
    const vista = map.getBounds()
    if (!puntos.some(p => vista.contains([p.lat, p.lng]))) {
      map.flyToBounds(L.latLngBounds(puntos.map(p => [p.lat, p.lng] as [number, number])), { padding: [32, 32], duration: 0.8 })
    }
  }, [map, puntos])

  // De lejos las áreas para el dedo se pisan: gana el colegio más cerca de
  // donde tocó, no el pin que quedó arriba.
  const tocar = useCallback((e: L.LeafletMouseEvent, propio: PuntoColegio) => {
    const ev = e.originalEvent
    let elegido = propio
    if (ev && 'clientX' in ev && ev.clientX) {
      const donde = map.mouseEventToContainerPoint(ev)
      const dist = (p: PuntoColegio) => map.latLngToContainerPoint([p.lat, p.lng]).distanceTo(donde)
      elegido = puntos.reduce((a, b) => (dist(b) < dist(a) ? b : a), propio)
    }
    setGlobo(g => ({ punto: elegido, vez: (g?.vez ?? 0) + 1 }))
    trackEvent('mapa_colegio_abierto', { colegio: nombreDe(elegido) })
  }, [map, puntos])

  const n = abierto ? contar(abierto.lat, abierto.lng) : 0

  return (
    <>
      {/* Capa propia, debajo de los precios (600): el colegio nunca tapa una casa. */}
      <Pane name="colegios" style={{ zIndex: 590 }}>
        {puntos.map(p => <PinColegio key={p.id} punto={p} t={activo === nombreDe(p) ? (celu ? 28 : 38) : t} color={celu && activo !== nombreDe(p) ? AZUL_SUAVE : AZUL} onTocar={tocar} />)}
      </Pane>
      {globo && abierto && (
        <Popup
          key={globo.vez}
          position={[abierto.lat, abierto.lng]}
          offset={[0, -8]}
          maxWidth={270}
          className="ippoliti-popup"
        >
          <div style={{ width: 230, fontFamily: RALEWAY, padding: '2px 0' }}>
            {abierto.colegios.map((c, i) => (
              <div key={c.id} style={{ marginTop: i ? 12 : 0 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25, color: 'var(--theme-ink, #1a1a1a)', margin: '0 0 4px' }}>{c.nombre}</h3>
                <p style={{ fontSize: 13, lineHeight: 1.4, color: 'var(--theme-muted, #4b5563)', margin: 0 }}>{resumenColegio(c)}</p>
              </div>
            ))}
            {n > 0 && (
              <button
                type="button"
                onClick={() => { setGlobo(null); onVerCerca(abierto.lat, abierto.lng, nombreDe(abierto)) }}
                style={{ display: 'block', width: '100%', marginTop: 14, minHeight: 44, background: '#1A5C38', color: '#fff', fontFamily: RALEWAY, fontSize: 14, fontWeight: 600, borderRadius: 8, border: 'none', cursor: 'pointer' }}
              >
                {n === 1 ? 'Ver la propiedad cerca' : <>Ver <span style={{ fontFamily: POPPINS }}>{n}</span> propiedades cerca</>}
              </button>
            )}
          </div>
        </Popup>
      )}
    </>
  )
}

const BIRRETE = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></svg>

export function BotonColegios({ activo, onToggle, lugar }: { activo: boolean; onToggle: () => void; lugar: 'compu' | 'completo' | 'celu' }) {
  const celu = lugar === 'celu'
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={activo}
      aria-label="Colegios"
      title={activo ? 'Ocultar colegios' : 'Ver colegios'}
      style={{
        position: 'absolute', zIndex: 1000,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 40,
        // Celular: un círculo más en la columna de satélite (148) y ubicación (100).
        // Compu: arriba, al lado de "pantalla completa" o de "Volver a la lista".
        ...(celu
          ? { bottom: 196, right: 10, width: 40, padding: 0 }
          : { top: 12, right: lugar === 'compu' ? 62 : 186, padding: '0 16px' }),
        borderRadius: 999, cursor: 'pointer', fontFamily: RALEWAY, fontSize: 14, fontWeight: 600,
        background: activo ? '#1A5C38' : 'var(--theme-surface, white)',
        color: activo ? '#fff' : celu ? 'var(--theme-muted, #374151)' : 'var(--theme-ink, #111827)',
        border: activo ? '1px solid #1A5C38' : '1px solid var(--theme-border, #e5e7eb)',
        boxShadow: '0 2px 6px rgba(0,0,0,0.2)', transition: 'background 0.15s, color 0.15s',
      }}
    >
      {BIRRETE}
      {!celu && 'Colegios'}
    </button>
  )
}
