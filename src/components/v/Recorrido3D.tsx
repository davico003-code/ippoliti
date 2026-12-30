'use client'

// Recorrido 3D de la propiedad en la ficha para compartir. En la ficha va solo
// la portada (liviana): el modelo se baja recién cuando la persona lo abre, y
// se abre a pantalla completa para que girarlo con el dedo no pelee con el
// scroll de la página. Cerrar: botón grande arriba o Esc.

import { useEffect, useRef, useState } from 'react'
import { Rotate3d, X } from 'lucide-react'
import { portadaViva, recorrido3dSrc } from '@/lib/casas-3d'
import TextoCon3D from '@/components/TextoCon3D'
import { trackEvent } from '@/lib/analytics'
import { contarEnHilo } from '@/lib/contar-ficha'
import { LINEA, TINTA } from './estilos'
import PortadaViva from './PortadaViva'

/** `propertyId`: solo en la ficha de la web, para contar quién lo abre. La ficha para compartir no mide nada. */
export default function Recorrido3D({ clave, propertyId }: { clave: string; propertyId?: number }) {
  const [abierto, setAbierto] = useState(false)
  const cerrarRef = useRef<HTMLButtonElement>(null)
  const abrirRef = useRef<HTMLButtonElement>(null)
  const base = `/casas-3d/${clave}/`
  const viva = portadaViva(clave)

  useEffect(() => {
    if (!abierto) return
    const abrir = abrirRef.current
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false)
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    cerrarRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      abrir?.focus()
    }
  }, [abierto])

  return (
    <>
      <button
        ref={abrirRef}
        type="button"
        onClick={() => {
          setAbierto(true)
          if (!propertyId) return
          trackEvent('casa_3d_girar', { casa: clave, property_id: String(propertyId) })
          contarEnHilo(propertyId, 'plano3d')
        }}
        className="vf-3d-portada"
        style={{
          position: 'relative',
          display: 'block',
          width: '100%',
          padding: 0,
          border: `1px solid ${LINEA}`,
          borderRadius: 16,
          overflow: 'hidden',
          background: '#EEF1EF',
          cursor: 'pointer',
          touchAction: 'manipulation',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${base}${viva ? 'portada-viva' : 'portada'}.webp`}
          alt="La propiedad vista en 3D"
          width={1100}
          height={750}
          loading="lazy"
          style={{ display: 'block', width: '100%', height: 'auto' }}
        />
        {viva && <PortadaViva src={`${base}portada-viva.mp4`} pausa={abierto} />}
        <span
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 16,
            transform: 'translateX(-50%)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            minHeight: 48,
            padding: '0 22px',
            borderRadius: 999,
            background: TINTA,
            color: '#fff',
            fontSize: 16,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            boxShadow: '0 6px 20px rgba(0,0,0,0.22)',
          }}
        >
          <Rotate3d size={20} aria-hidden="true" />
          <span><TextoCon3D texto="Girarlo en 3D" /></span>
        </span>
      </button>

      {abierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Recorrido en 3D"
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#fff', display: 'flex', flexDirection: 'column', overscrollBehavior: 'contain' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px 0 16px', paddingTop: 'max(8px, env(safe-area-inset-top))' }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: TINTA }}><TextoCon3D texto="Recorrelo en 3D" /></span>
            <button
              ref={cerrarRef}
              type="button"
              onClick={() => setAbierto(false)}
              aria-label="Cerrar el recorrido en 3D"
              style={{ width: 48, height: 48, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: 0, borderRadius: 999, background: 'transparent', color: TINTA, cursor: 'pointer', touchAction: 'manipulation' }}
            >
              <X size={26} aria-hidden="true" />
            </button>
          </div>
          <iframe
            src={recorrido3dSrc(clave)}
            title="Modelo 3D de la propiedad"
            style={{ flex: 1, minHeight: 0, width: '100%', border: 0, paddingBottom: 'env(safe-area-inset-bottom)' }}
          />
        </div>
      )}
    </>
  )
}
