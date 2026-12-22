'use client'

// Mapa de /colegios-funes: un pin por colegio, sincronizado con la lista.

import 'leaflet/dist/leaflet.css'
import { useEffect, useMemo } from 'react'
import { MapContainer, Marker, Tooltip, ZoomControl, useMap } from 'react-leaflet'
import L from 'leaflet'
import CapaCalles from '@/components/CapaCalles'
import type { Colegio } from '@/data/colegios-funes'

const VERDE = '#17613C'
const AZUL = '#2d5a8a'
const GRIS = '#6b7280'

export const colorColegio = (c: Pick<Colegio, 'gestion' | 'fuera'>) => (c.fuera ? GRIS : c.gestion === 'privado' ? VERDE : AZUL)

function icono(c: Colegio, activo: boolean) {
  const t = activo ? 42 : 30
  return L.divIcon({
    className: '',
    html: `<div style="width:${t}px;height:${t}px;border-radius:50%;background:${colorColegio(c)};border:${activo ? 3 : 2}px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center"><svg xmlns="http://www.w3.org/2000/svg" width="${t / 2}" height="${t / 2}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg></div>`,
    iconSize: [t, t],
    iconAnchor: [t / 2, t / 2],
  })
}

function Encuadre({ colegios, activo }: { colegios: Colegio[]; activo?: Colegio }) {
  const map = useMap()
  // Al filtrar se ajusta a lo que queda; los de afuera de Funes no achican el mapa.
  const clave = colegios.map((c) => c.id).join()
  useEffect(() => {
    const de = colegios.filter((c) => !c.fuera)
    const puntos = (de.length ? de : colegios).map((c) => [c.lat, c.lng] as [number, number])
    if (puntos.length) map.fitBounds(puntos, { padding: [32, 32], maxZoom: 15 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, clave])
  useEffect(() => {
    if (activo) map.setView([activo.lat, activo.lng], Math.max(map.getZoom(), 15))
  }, [map, activo])
  return null
}

export default function MapaColegiosClient({ colegios, activo, onElegir }: { colegios: Colegio[]; activo?: string; onElegir: (id: string) => void }) {
  const elegido = useMemo(() => colegios.find((c) => c.id === activo), [colegios, activo])
  return (
    <MapContainer center={[-32.918, -60.82]} zoom={13} scrollWheelZoom={false} zoomControl={false} style={{ height: '100%', width: '100%' }}>
      <CapaCalles />
      <ZoomControl position="bottomright" />
      <Encuadre colegios={colegios} activo={elegido} />
      {colegios.map((c) => (
        <Marker
          key={c.id}
          position={[c.lat, c.lng]}
          icon={icono(c, c.id === activo)}
          title={c.nombre}
          alt={c.nombre}
          zIndexOffset={c.id === activo ? 1000 : 0}
          eventHandlers={{ click: () => onElegir(c.id) }}
        >
          <Tooltip direction="top" offset={[0, -16]}>{c.nombre}</Tooltip>
        </Marker>
      ))}
    </MapContainer>
  )
}
