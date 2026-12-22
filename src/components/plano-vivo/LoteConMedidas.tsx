'use client'

// El lote dibujado a escala y orientado igual que en el plano del barrio: el
// norte siempre arriba y la calle del lado que está. Con la medida de cada
// lado y la zona dentro de los retiros.

import { metros } from '@/lib/plano-vivo/medidas'
import type { CotaDibujo, DibujoLote, Punto } from '@/lib/plano-vivo/tipos'

const POPPINS = "var(--font-poppins, 'Poppins'), system-ui, sans-serif"
const VERDE = '#17613C'
/** En píxeles, desde el lado hacia afuera: la medida y la calle. */
const COTA = 15
const CALLE = { desde: 28, alto: 22, vuelo: 34 }

/** Grados para acostar un texto sobre su lado sin que quede cabeza abajo. */
function acostado([nx, ny]: Punto) {
  const g = (Math.atan2(ny, nx) * 180) / Math.PI + 90
  const r = ((g % 180) + 180) % 180
  return r > 90 ? r - 180 : r
}

export default function LoteConMedidas({ dibujo, ancho, alto }: { dibujo: DibujoLote; ancho: number; alto: number }) {
  const varios = dibujo.unidades.length > 1
  const frentes = dibujo.unidades.flatMap((u) => u.lados.filter((l) => l.frente))
  const n = frentes[0].normal
  const t: Punto = [-n[1], n[0]]
  const sobre = (p: Punto, d: Punto) => p[0] * d[0] + p[1] * d[1]
  // La calle corre a lo largo de todos los frentes del aviso.
  const puntas = frentes.flatMap((f) => [sobre(f.medio, t) - f.metros / 2, sobre(f.medio, t) + f.metros / 2])
  const [t0, t1] = [Math.min(...puntas), Math.max(...puntas)]
  const borde = Math.max(...frentes.map((f) => sobre(f.medio, n)))
  const enCalle = (s: number): Punto => [t[0] * s + n[0] * borde, t[1] * s + n[1] * borde]

  // Todo lo que tiene que entrar: un punto en metros más un corrimiento en píxeles.
  const fin = CALLE.desde + CALLE.alto
  const ocupa: Array<[Punto, Punto]> = [
    ...dibujo.unidades.flatMap((u) => [
      ...u.contorno.map((p): [Punto, Punto] => [p, [0, 0]]),
      ...u.lados.filter((l) => !l.compartido).flatMap((l) => [-26, 26].map((s): [Punto, Punto] => [l.medio, [l.normal[0] * (COTA + 8) - l.normal[1] * s, l.normal[1] * (COTA + 8) + l.normal[0] * s]])),
    ]),
    [enCalle(t0), [n[0] * fin - t[0] * CALLE.vuelo, n[1] * fin - t[1] * CALLE.vuelo]],
    [enCalle(t1), [n[0] * fin + t[0] * CALLE.vuelo, n[1] * fin + t[1] * CALLE.vuelo]],
  ]
  const caja = (k: number) => {
    const xs = ocupa.map(([p, d]) => p[0] * k + d[0]), ys = ocupa.map(([p, d]) => p[1] * k + d[1])
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
  }
  let k = Math.min(ancho / dibujo.ancho, alto / dibujo.alto)
  for (let c = caja(k); k > 0.5 && (c.x1 - c.x0 > ancho - 12 || c.y1 - c.y0 > alto - 8); c = caja(k)) k *= 0.985
  const c = caja(k)
  const ox = (ancho - c.x0 - c.x1) / 2, oy = (alto - c.y0 - c.y1) / 2
  const a = ([x, y]: Punto): Punto => [ox + x * k, oy + y * k]
  const trazo = (p: Punto[]) => p.map((q) => a(q).map((v) => v.toFixed(1)).join(',')).join(' ')
  const poner = (l: CotaDibujo, d: number) => {
    const [x, y] = a(l.medio)
    return `translate(${(x + l.normal[0] * d).toFixed(1)} ${(y + l.normal[1] * d).toFixed(1)}) rotate(${acostado(l.normal).toFixed(1)})`
  }
  // A lo largo del fondo, hacia la parte de abajo del dibujo.
  const baja: Punto = n[1] < 0 ? [-n[0], -n[1]] : n

  const largoCalle = (t1 - t0) * k + CALLE.vuelo * 2
  const [mx, my] = a(enCalle((t0 + t1) / 2))
  const calle = { x: mx + n[0] * (CALLE.desde + CALLE.alto / 2), y: my + n[1] * (CALLE.desde + CALLE.alto / 2) }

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
      <g transform={`translate(${calle.x.toFixed(1)} ${calle.y.toFixed(1)}) rotate(${acostado(n).toFixed(1)})`}>
        <rect x={-largoCalle / 2} y={-CALLE.alto / 2} width={largoCalle} height={CALLE.alto} rx={6} fill="#D9D9D6" />
        <image href="/logo-si-inmobiliaria.svg" x={-largoCalle / 2 + 8} y={-5} width={72} height={10} opacity={0.75} />
        <text x={largoCalle / 2 - 12} y={4} textAnchor="end" fontSize={12} fontWeight={500} fill="#4b5563">Calle</text>
      </g>

      {dibujo.unidades.map((u) => {
        const xs = u.interior.map((p) => a(p)[0]), ys = u.interior.map((p) => a(p)[1])
        const libre = Math.min(...u.ladosInterior.filter((l) => l.metros >= 2).map((l) => l.metros)) * k
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2
        return (
          <g key={u.lote}>
            <polygon points={trazo(u.contorno)} fill="#B9D89A" stroke={VERDE} strokeWidth={2} strokeLinejoin="round" />
            <polygon className="lm-zona" points={trazo(u.interior)} fill="#fff" fillOpacity={0.72} stroke={VERDE} strokeWidth={1.4} strokeDasharray="5 4" strokeLinejoin="round" />
            {/* A lo largo del lote: número, medidas de los costados y, si entra, para qué es la zona. */}
            {varios && <text x={cx - baja[0] * 36} y={cy - baja[1] * 36 + 5} textAnchor="middle" fontSize={15} fontWeight={700} fill={VERDE}>{u.lote}</text>}
            {libre >= 64 && (
              <text textAnchor="middle" fontSize={libre < 74 ? 10.5 : 12} fontWeight={600} fill="#1f3d2c">
                <tspan x={cx + baja[0] * 50} y={cy + baja[1] * 50 - 3}>Zona para</tspan>
                <tspan x={cx + baja[0] * 50} dy={14}>construir</tspan>
              </text>
            )}
            {u.ladosInterior.filter((l) => l.metros >= 2).map((l, i) => (
              <text key={`i${i}`} className="lm-interior" transform={poner(l, -11)} dy={4} textAnchor="middle" fontSize={11} fontWeight={600} fill={VERDE}>
                {metros(l.metros)}{l.metros * k < 56 ? '' : ' m'}
              </text>
            ))}
            {u.lados.filter((l) => !l.compartido && l.metros >= 2).map((l, i) => {
              const justo = varios && l.metros * k < 60
              return (
                <text key={i} transform={poner(l, COTA)} dy={4.5} textAnchor="middle" fontSize={justo ? 11.5 : 13} fontWeight={600} fill="currentColor">
                  {metros(l.metros)}{justo ? '' : ' m'}
                </text>
              )
            })}
          </g>
        )
      })}

      {/* Norte: siempre arriba, como en el plano. */}
      <g transform={`translate(${ancho - 22} 30)`}>
        <text x={0} y={-14} textAnchor="middle" fontSize={11} fontWeight={600} fill="currentColor">N</text>
        <path d="M0 -10 L6 12 L0 8 L-6 12 Z" fill="currentColor" />
      </g>
    </svg>
  )
}
