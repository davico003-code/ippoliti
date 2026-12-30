'use client'

// La portada del 3D en movimiento: una foto real cae en el lugar de la casa
// donde se sacó. Va encima de la foto quieta, que es su primer cuadro, así que
// si no baja queda esa imagen y no se nota. Se baja recién cuando se ve.
//
// Con el modo de bajo consumo (iPhone con poca batería, Mac sin enchufar)
// Safari no deja arrancar solo a ningún video, pero sí a las imágenes
// animadas, y acepta el mismo mp4 como imagen: se cambia a eso.

import { useEffect, useRef, useState } from 'react'

const ENCIMA = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' } as const

export default function PortadaViva({ src, pausa }: { src: string; pausa: boolean }) {
  const caja = useRef<HTMLSpanElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [seVe, setSeVe] = useState(false)
  const [comoImagen, setComoImagen] = useState(false)
  const [anda, setAnda] = useState(false)
  const corre = seVe && !pausa

  useEffect(() => {
    const red = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (!caja.current || red?.saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const mira = new IntersectionObserver(([e]) => setSeVe(e.isIntersecting), { threshold: 0.25 })
    mira.observe(caja.current)
    return () => mira.disconnect()
  }, [])

  useEffect(() => {
    const v = video.current
    if (!v) return
    if (!corre) return v.pause()
    v.muted = true // React no lo escribe en el HTML y sin esto Safari no lo deja arrancar solo
    if (!v.src) v.src = src
    v.play().catch((e: unknown) => {
      if ((e as DOMException)?.name === 'NotAllowedError') setComoImagen(true)
    })
  }, [corre, src])

  return (
    <span ref={caja} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {!comoImagen && (
        <video
          ref={video}
          muted
          loop
          playsInline
          preload="none"
          disablePictureInPicture
          tabIndex={-1}
          onPlaying={() => setAnda(true)}
          style={{ ...ENCIMA, opacity: anda ? 1 : 0 }}
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {comoImagen && corre && <img src={src} alt="" style={ENCIMA} />}
    </span>
  )
}
