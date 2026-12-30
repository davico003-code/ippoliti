'use client'

import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useMemo } from 'react'
import { MapContainer, Marker, useMap } from 'react-leaflet'
import L from 'leaflet'
import CapaCalles from './CapaCalles'
import { crearPin } from '@/lib/pin-mapa'

const markerIcon = crearPin()

function FlyTo({ center }: { center: [number, number] }) {
  const map = useMap()
  const prev = useRef<string>('')
  useEffect(() => {
    const key = center.join(',')
    if (key !== prev.current) {
      prev.current = key
      map.flyTo(center, 15, { duration: 0.8 })
    }
  }, [center, map])
  return null
}

interface Props {
  center: [number, number]
  onPositionChange: (lat: number, lng: number) => void
}

export default function TasacionesMap({ center, onPositionChange }: Props) {
  const handlers = useMemo(() => ({
    dragend(e: L.DragEndEvent) {
      const latlng = e.target.getLatLng()
      onPositionChange(latlng.lat, latlng.lng)
    },
  }), [onPositionChange])

  return (
    <div className="w-full h-[280px] rounded-2xl overflow-hidden">
      <MapContainer
        center={center}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={false}
        zoomControl={false}
      >
        <CapaCalles maxZoom={19} />
        <FlyTo center={center} />
        <Marker
          position={center}
          icon={markerIcon}
          draggable
          title="Ubicación estimada de la propiedad; podés arrastrarla"
          alt="Ubicación estimada de la propiedad"
          eventHandlers={handlers}
        />
      </MapContainer>
    </div>
  )
}
