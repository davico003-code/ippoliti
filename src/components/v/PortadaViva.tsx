'use client'

// La portada del 3D en movimiento: una foto real cae en el lugar de la casa
// donde se sacó. Va encima de la foto quieta, que es su primer cuadro, así que
// si el video no baja o el celular no lo deja arrancar (poca batería, ahorro de
// datos) queda esa imagen y no se nota. Se baja recién cuando se ve.

import { useEffect, useRef, useState } from 'react'

export default function PortadaViva({ src, pausa }: { src: string; pausa: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [anda, setAnda] = useState(false)

  useEffect(() => {
    const v = ref.current
    if (!v || pausa) return
    const red = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (red?.saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    v.muted = true // React no lo escribe en el HTML y sin esto Safari no lo deja arrancar solo
    let seVe = false
    const seguir = () => {
      if (seVe && v.paused) v.play().catch(() => {})
    }
    const mira = new IntersectionObserver(
      ([e]) => {
        seVe = e.isIntersecting
        if (!seVe) return v.pause()
        if (!v.src) v.src = src
        seguir()
      },
      { threshold: 0.25 },
    )
    mira.observe(v)
    document.addEventListener('touchend', seguir, { passive: true })
    return () => {
      mira.disconnect()
      document.removeEventListener('touchend', seguir)
      v.pause()
    }
  }, [src, pausa])

  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      aria-hidden="true"
      tabIndex={-1}
      onPlaying={() => setAnda(true)}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: anda ? 1 : 0, pointerEvents: 'none' }}
    />
  )
}
