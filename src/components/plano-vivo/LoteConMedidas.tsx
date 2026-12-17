'use client'

// El lote dibujado a escala, con la medida de cada lado y la zona dentro de
// los retiros. El frente va siempre abajo, contra la calle.

import { metros } from '@/lib/plano-vivo/medidas'
import type { DibujoLote, Punto } from '@/lib/plano-vivo/tipos'

const POPPINS = "var(--font-poppins, 'Poppins'), system-ui, sans-serif"
const VERDE = '#17613C'

export default function LoteConMedidas({ dibujo, ancho, alto }: { dibujo: DibujoLote; ancho: number; alto: number }) {
  const lados = { x: 66, arriba: 30, abajo: 60 }
  const k = Math.min((ancho - lados.x * 2) / dibujo.ancho, (alto - lados.arriba - lados.abajo) / dibujo.alto)
  const ox = (ancho - dibujo.ancho * k) / 2
  const oy = lados.arriba + (alto - lados.arriba - lados.abajo - dibujo.alto * k) / 2
  const a = ([x, y]: Punto): Punto => [ox + x * k, oy + y * k]
  const trazo = (p: Punto[]) => p.map((q) => a(q).map((n) => n.toFixed(1)).join(',')).join(' ')
  const piso = oy + dibujo.alto * k
  const varios = dibujo.unidades.length > 1

  return (
    <svg
      viewBox={`0 0 ${ancho} ${alto}`}
      width={ancho}
      height={alto}
      role="img"
      aria-label={`Lote de ${metros(dibujo.frente)} metros de frente${dibujo.fondo ? ` por ${metros(dibujo.fondo)} de fondo` : ''}, frente al ${dibujo.rumbo}`}
      className="pointer-events-none block h-auto w-full select-none text-gray-900"
      style={{ fontFamily: POPPINS }}
    >
      {/* Calle */}
      <rect x={14} y={piso + 30} width={ancho - 28} height={22} rx={6} fill="#D9D9D6" />
      <text x={ancho / 2} y={piso + 45} textAnchor="middle" fontSize={12} fontWeight={500} fill="#4b5563">Calle</text>
      <image href="/logo-si-inmobiliaria.svg" x={22} y={piso + 36} width={72} height={10} opacity={0.75} />

      {dibujo.unidades.map((u) => {
        const xs = u.interior.map((p) => a(p)[0]), ys = u.interior.map((p) => a(p)[1])
        const libre = Math.max(...xs) - Math.min(...xs)
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2
        return (
          <g key={u.lote}>
            <polygon points={trazo(u.contorno)} fill="#B9D89A" stroke={VERDE} strokeWidth={2} strokeLinejoin="round" />
            <polygon className="lm-zona" points={trazo(u.interior)} fill="#fff" fillOpacity={0.72} stroke={VERDE} strokeWidth={1.4} strokeDasharray="5 4" strokeLinejoin="round" />
            {/* De arriba abajo: número de lote, medidas de los costados y, si entra, para qué es la zona. */}
            {varios && <text x={cx} y={cy - 30} textAnchor="middle" fontSize={15} fontWeight={700} fill={VERDE}>{u.lote}</text>}
            {libre >= 64 && (
              <text textAnchor="middle" fontSize={libre < 74 ? 10.5 : 12} fontWeight={600} fill="#1f3d2c">
                <tspan x={cx} y={cy + 44}>Zona para</tspan>
                <tspan x={cx} dy={14}>construir</tspan>
              </text>
            )}
            {u.ladosInterior.filter((l) => l.metros >= 2).map((l, i) => {
              const [mx, my] = a(l.medio)
              const costado = Math.abs(l.normal[0]) > 0.5
              // Adentro del recuadro y acostada sobre su lado.
              const x = mx - l.normal[0] * 10, y = my - l.normal[1] * 11
              const texto = `${metros(l.metros)}${!costado && l.metros * k < 56 ? '' : ' m'}`
              return (
                <text key={`i${i}`} className="lm-interior" transform={`translate(${x} ${y})${costado ? ' rotate(-90)' : ''}`} dy={4} textAnchor="middle" fontSize={11} fontWeight={600} fill={VERDE}>{texto}</text>
              )
            })}
            {u.lados.filter((l) => !l.compartido && l.metros >= 2).map((l, i) => {
              const [mx, my] = a(l.medio)
              const costado = Math.abs(l.normal[0]) > 0.5
              const justo = varios && !costado && l.metros * k < 60
              return (
                <text
                  key={i}
                  x={mx + l.normal[0] * (costado ? 9 : 14)}
                  y={my + l.normal[1] * (costado ? 9 : 15) + 4.5}
                  textAnchor={costado ? (l.normal[0] > 0 ? 'start' : 'end') : 'middle'}
                  fontSize={justo ? 11.5 : 13}
                  fontWeight={600}
                  fill="currentColor"
                >
                  {metros(l.metros)}{justo ? '' : ' m'}
                </text>
              )
            })}
          </g>
        )
      })}

      {/* Norte */}
      <g transform={`translate(${ancho - 30} 34)`}>
        <g transform={`rotate(${dibujo.norte})`}>
          <path d="M0 -15 L6 7 L0 3 L-6 7 Z" fill="currentColor" />
        </g>
        <text x={0} y={30} textAnchor="middle" fontSize={11} fontWeight={600} fill="currentColor">N</text>
      </g>
    </svg>
  )
}
