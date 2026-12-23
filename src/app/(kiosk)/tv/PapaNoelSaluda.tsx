'use client'

// Papá Noel de foto real (David, 23-dic-2026: "más realista"): se agarra del borde
// de abajo de la PANTALLA, sube haciendo fuerza, mira el anuncio sorprendido,
// vuelve al frente y levanta el pulgar. Todo mímica, sin sonido. Los cuadros vienen
// en láminas (scripts/navidad/papa_noel_saluda.py) y se dibujan en un canvas: el
// navegador viejo de la tele no sabe pasar video con fondo transparente. Nunca tapa
// el precio ni los datos.

import { useEffect, useRef } from 'react'
import { SALUDO } from './papa-noel-cuadros'

const CADA_MS = 26_000 // no es múltiplo de los 16 s de cada propiedad: le toca a todas
const PRIMERO_MS = 5_000
const SUBE_MS = 700

export default function PapaNoelSaluda() {
  const caja = useRef<HTMLDivElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const ctx = lienzo.current?.getContext('2d')
    const div = caja.current
    if (!ctx || !div) return
    const { ancho, alto, columnas, porLamina, cuadros, fps, laminas } = SALUDO
    const imgs = laminas.map((src) => {
      const im = new Image()
      im.src = src
      return im
    })
    const timers: ReturnType<typeof setTimeout>[] = []
    let ritmo: ReturnType<typeof setInterval> | undefined
    const dibujar = (n: number) => {
      const k = n % porLamina
      ctx.clearRect(0, 0, ancho, alto)
      ctx.drawImage(imgs[Math.floor(n / porLamina)], (k % columnas) * ancho, Math.floor(k / columnas) * alto, ancho, alto, 0, 0, ancho, alto)
    }
    const salir = () => {
      // Sin las láminas bajadas no sale: mejor nada que una caja vacía.
      if (!imgs.every((im) => im.complete && im.naturalWidth > 0)) return
      if (ritmo) clearInterval(ritmo)
      const t0 = Date.now()
      dibujar(0)
      div.className = 'nav-saluda nav-saluda-on'
      ritmo = setInterval(() => {
        const n = Math.floor(((Date.now() - t0 - SUBE_MS / 2) / 1000) * fps)
        if (n < cuadros) return dibujar(Math.max(0, n))
        if (ritmo) clearInterval(ritmo)
        div.className = 'nav-saluda'
      }, 1000 / fps)
    }
    timers.push(setTimeout(salir, PRIMERO_MS))
    const ciclo = setInterval(() => timers.push(setTimeout(salir, PRIMERO_MS)), CADA_MS)
    return () => {
      clearInterval(ciclo)
      if (ritmo) clearInterval(ritmo)
      timers.forEach(clearTimeout)
    }
  }, [])

  return (
    <div ref={caja} className="nav-saluda" aria-hidden="true">
      <canvas ref={lienzo} width={SALUDO.ancho} height={SALUDO.alto} />
    </div>
  )
}

export const CSS_SALUDA = `
  /* Parada (vidriera): las plantas de la vereda tapan el tercio de abajo, así que sube
     por detrás del bloque del título y queda sobre la esquina de la foto, a la altura de
     los ojos (David, 23-dic-2026: "la 1, pero un poco más chico"). La caja recorta la
     subida para que no pise el título. 54vmin de ancho → 35.63vmin de alto (576×380). */
  .nav-saluda { position: absolute; right: 5.93vmin; top: 35.1vmin; width: 54vmin; height: 35.63vmin; overflow: hidden;
    z-index: 7; pointer-events: none; }
  .nav-saluda canvas { display: block; width: 100%; height: auto; will-change: transform;
    transform: translate3d(0, 105%, 0); transition: transform ${SUBE_MS}ms cubic-bezier(.4,0,1,1); }
  .nav-saluda-on canvas { transform: none; transition-timing-function: cubic-bezier(.2,.8,.3,1); }
  /* Acostada: abajo a la izquierda de la pantalla (David, 22-dic-2026), espejado para que mire hacia el precio. */
  @media (orientation: landscape) {
    .tv-root:not(.tv-modo-vertical) .nav-saluda { right: auto; left: 0; top: auto; bottom: -1vmin; width: 58vmin; height: auto; overflow: visible; }
    .tv-root:not(.tv-modo-vertical) .nav-saluda canvas { transform: translate3d(0, 105%, 0) scaleX(-1); }
    .tv-root:not(.tv-modo-vertical) .nav-saluda-on canvas { transform: scaleX(-1); transition-timing-function: cubic-bezier(.2,1.3,.4,1); }
  }
`
