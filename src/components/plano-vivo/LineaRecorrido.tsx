'use client'

// La línea que sale del ingreso, dobla por las calles y llega al lote, como en
// un navegador. Se dibuja sola una vez; si se mueve el plano, la línea lo sigue.

import { useEffect, useRef } from 'react'
import { trazoDe } from '@/lib/plano-vivo/recorrido'
import type { Recorrido } from '@/lib/plano-vivo/tipos'

const AZUL = '#1A6DF0'

/** Milisegundos: los caminos largos tardan un poco más, sin pasar de 2,3 s. */
const duracionDe = (r: Recorrido) => Math.min(2300, 1100 + r.metros * 0.75)

export default function LineaRecorrido({ recorrido, k, espera, alLlegar }: { recorrido: Recorrido; k: number; espera: number; alLlegar: () => void }) {
  const borde = useRef<SVGPathElement>(null)
  const linea = useRef<SVGPathElement>(null)
  const auto = useRef<SVGGElement>(null)
  const llegar = useRef(alLlegar)
  llegar.current = alLlegar

  useEffect(() => {
    const camino = linea.current
    if (!camino || !borde.current || !auto.current) return
    const largo = camino.getTotalLength()
    const poner = (p: number) => {
      const s = `${largo * p} ${largo}`
      camino.style.strokeDasharray = s
      borde.current!.style.strokeDasharray = s
      const q = camino.getPointAtLength(largo * p)
      auto.current!.setAttribute('transform', `translate(${q.x} ${q.y})`)
      auto.current!.style.opacity = p > 0 && p < 1 ? '1' : '0'
      const ver = p > 0 ? '1' : '0'
      camino.style.opacity = ver
      borde.current!.style.opacity = ver
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { poner(1); llegar.current(); return }
    poner(0)
    const t0 = performance.now() + espera, dura = duracionDe(recorrido)
    let cuadro = requestAnimationFrame(function paso(t) {
      const p = Math.min(1, Math.max(0, (t - t0) / dura))
      poner(p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2)
      if (p < 1) cuadro = requestAnimationFrame(paso)
      else llegar.current()
    })
    return () => cancelAnimationFrame(cuadro)
  }, [recorrido, espera])

  const d = trazoDe(recorrido.puntos)
  const [x, y] = recorrido.puntos[0]
  const comun = { d, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <g>
      <path ref={borde} {...comun} stroke="#fff" strokeWidth={9 / k} style={{ opacity: 0 }} />
      <path ref={linea} {...comun} stroke={AZUL} strokeWidth={5.5 / k} style={{ opacity: 0 }} />
      <circle cx={x} cy={y} r={7 / k} fill="#fff" stroke={AZUL} strokeWidth={4 / k} />
      <g ref={auto} style={{ opacity: 0 }}>
        <circle r={17 / k} fill={AZUL} opacity={0.22} />
        <circle r={8.5 / k} fill={AZUL} stroke="#fff" strokeWidth={3 / k} />
      </g>
    </g>
  )
}
