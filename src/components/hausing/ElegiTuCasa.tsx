'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react'
import Image from '@/components/Imagen'
import HausingWhatsLink from './HausingWhatsLink'

// "La colección": un escenario a pantalla completa que pasa de casa en casa
// (como las historias), con las cinco siempre a un toque; cada una se abre
// (fotos + ficha + consultar) sin salir de la página.
// En el celular las fotos van una abajo de la otra (regla de la web, 2-dic-2026).

export interface CasaHausing {
  id: number
  slug: string
  titulo: string
  nombre: string
  barrioKey: string | null
  barrioNombre: string | null
  barrioHref: string | null
  estado: { tipo: 'inmediata' | 'obra' | 'estrenar'; label: string } | null
  fotos: string[]
  precio: string
  resumen: [string, string][]
  ficha: [string, string][]
}

const HASH = /^#casa-(\d+)$/
const PASO_MS = 6000
const dos = (x: number) => String(x).padStart(2, '0')

export default function ElegiTuCasa({ casas }: { casas: CasaHausing[] }) {
  const [i, setI] = useState(0)
  // Pasa sola de casa en casa (como las historias) hasta que la persona elige una.
  const [sola, setSola] = useState(true)
  const [aLaVista, setALaVista] = useState(false)
  const [encima, setEncima] = useState(false)
  // "Reducir movimiento" del teléfono: no pasa sola.
  const [quieto, setQuieto] = useState(false)
  // Las fotos se piden de a una: la que se ve y la que sigue.
  const [vistas, setVistas] = useState<Set<number>>(() => new Set())
  const [abierta, setAbierta] = useState<CasaHausing | null>(null)
  const hoja = useRef<HTMLDialogElement>(null)
  const escenario = useRef<HTMLDivElement>(null)
  const n = casas.length
  const actual = casas[Math.min(i, n - 1)]

  const elegir = useCallback(
    (k: number) => {
      setSola(false)
      setI(((k % n) + n) % n)
    },
    [n],
  )

  useEffect(() => {
    const el = escenario.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setALaVista(e.isIntersecting), { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    setQuieto(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [])

  useEffect(() => {
    if (!aLaVista) return
    setVistas(v => {
      const sig = (i + 1) % n
      if (v.has(i) && v.has(sig)) return v
      return new Set(v).add(i).add(sig)
    })
  }, [aLaVista, i, n])

  const corriendo = sola && aLaVista && !abierta && !encima && !quieto && n > 1

  useEffect(() => {
    if (!corriendo) return
    const t = window.setTimeout(() => setI(x => (x + 1) % n), PASO_MS)
    return () => window.clearTimeout(t)
  }, [corriendo, i, n])

  const abrir = useCallback((c: CasaHausing, conHistorial = true) => {
    setSola(false)
    setAbierta(c)
    // El Atrás del teléfono cierra la casa en vez de sacarte de la página.
    if (conHistorial) window.history.pushState({ hsxCasa: c.id }, '', `#casa-${c.id}`)
  }, [])

  const cerrar = useCallback(() => {
    if (window.history.state?.hsxCasa) window.history.back()
    else {
      setAbierta(null)
      if (HASH.test(window.location.hash)) window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [])

  useEffect(() => {
    // Link directo a una casa (#casa-123) y botón Atrás.
    const desdeHash = () => {
      const id = Number(window.location.hash.match(HASH)?.[1])
      setAbierta(id ? casas.find(c => c.id === id) ?? null : null)
    }
    desdeHash()
    window.addEventListener('popstate', desdeHash)
    return () => window.removeEventListener('popstate', desdeHash)
  }, [casas])

  useEffect(() => {
    const d = hoja.current
    if (!d) return
    if (abierta && !d.open) d.showModal()
    if (!abierta && d.open) d.close()
    if (abierta) d.scrollTop = 0
  }, [abierta])

  const mensaje = `Hola, me interesa la casa Hausing ${actual.nombre}${actual.barrioNombre ? ` en ${actual.barrioNombre}` : ''}. ¿Podemos coordinar una visita?`

  return (
    <>
      <div
        className="esc"
        ref={escenario}
        onFocusCapture={() => setSola(false)}
        onPointerEnter={e => e.pointerType === 'mouse' && setEncima(true)}
        onPointerLeave={() => setEncima(false)}
      >
        <div className="esc-fotos" aria-hidden="true">
          {casas.map((c, k) =>
            c.fotos[0] && vistas.has(k) ? (
              <Image
                key={c.id}
                src={c.fotos[0]}
                alt=""
                fill
                sizes="100vw"
                className={k === i ? 'on' : ''}
              />
            ) : null,
          )}
        </div>
        <div className="esc-velo" />
        {n > 1 && (
          <>
            <button type="button" className="esc-lado izq" onClick={() => elegir(i - 1)} aria-label="Casa anterior">
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="esc-lado der" onClick={() => elegir(i + 1)} aria-label="Casa siguiente">
              <ChevronRight aria-hidden="true" />
            </button>
          </>
        )}

        <div className="wrap esc-cont">
          <ol className="esc-tabs">
            {casas.map((c, k) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => elegir(k)}
                  aria-current={k === i ? 'true' : undefined}
                  aria-label={`${c.nombre}${c.barrioNombre ? `, ${c.barrioNombre}` : ''}, ${c.precio}`}
                >
                  <span className={`barra ${k < i ? 'llena' : ''}`}>
                    {k === i && <i key={`${i}-${corriendo}`} className={corriendo ? 'corre' : 'llena'} />}
                  </span>
                  <span className="num tn">{dos(k + 1)}</span>
                  <span className="td">
                    <b>{c.nombre}</b>
                    {c.barrioNombre && <span>{c.barrioNombre}</span>}
                  </span>
                  <span className="num tp">{c.precio}</span>
                </button>
              </li>
            ))}
          </ol>

          <div className="esc-info" key={actual.id}>
            <span className="num esc-num" aria-hidden="true">
              {dos(i + 1)}
            </span>
            <div className="esc-txt">
              {actual.barrioNombre && <p className="rotulo">{actual.barrioNombre}</p>}
              <h3 onClick={() => abrir(actual)}>{actual.nombre}</h3>
              {actual.estado && (
                <p className={`est ${actual.estado.tipo === 'obra' ? 'obra' : ''}`}>
                  <i aria-hidden="true" />
                  {actual.estado.label}
                </p>
              )}
              <p className="datos">
                {actual.resumen.map(([valor, etiqueta]) => (
                  <span key={etiqueta}>
                    <b>{valor}</b> {etiqueta}
                  </span>
                ))}
              </p>
              <p className="num precio">{actual.precio}</p>
              <div className="esc-bot">
                {/* Link real a la ficha (Google, abrir en otra pestaña); el toque normal abre la casa acá. */}
                <a
                  href={`/propiedades/${actual.slug}`}
                  className="btn claro"
                  onClick={e => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
                    e.preventDefault()
                    abrir(actual)
                  }}
                >
                  Ver la casa <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <HausingWhatsLink mensaje={mensaje} propertyId={actual.id} titulo={actual.titulo} className="btn vidrio solo-compu">
                  Consultar
                </HausingWhatsLink>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Las fichas de todas las casas, para Google y lectores de pantalla. */}
      <ul className="hsx-oculto">
        {casas.map(c => (
          <li key={c.id}>
            <a href={`/propiedades/${c.slug}`}>
              {c.titulo} — {c.precio}
            </a>
          </li>
        ))}
      </ul>

      <dialog
        ref={hoja}
        className="hsx hsx-hoja"
        aria-label={abierta ? `${abierta.nombre}${abierta.barrioNombre ? `, ${abierta.barrioNombre}` : ''}` : undefined}
        onCancel={e => {
          e.preventDefault()
          cerrar()
        }}
        // Por si el navegador la cierra por su cuenta (sin pasar por "cancel").
        onClose={() => {
          if (abierta) cerrar()
        }}
        // Clic en el fondo oscuro (fuera del recuadro) = cerrar.
        onClick={e => {
          if (e.target !== e.currentTarget) return
          const r = e.currentTarget.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cerrar()
        }}
      >
        {abierta && <Casa key={abierta.id} c={abierta} cerrar={cerrar} />}
      </dialog>
    </>
  )
}

function Casa({ c, cerrar }: { c: CasaHausing; cerrar: () => void }) {
  const mensaje = `Hola, me interesa la casa Hausing ${c.nombre}${c.barrioNombre ? ` en ${c.barrioNombre}` : ''}. ¿Podemos coordinar una visita?`
  const [primera, ...resto] = c.fotos
  const foto = (src: string, i: number) => (
    <Image
      key={src}
      src={src}
      alt={`${c.nombre}, foto ${i + 1}`}
      width={1200}
      height={800}
      sizes="(max-width:860px) 100vw, 700px"
      loading={i === 0 ? 'eager' : 'lazy'}
    />
  )
  return (
    <>
      <button type="button" className="cerrar" onClick={cerrar} aria-label="Cerrar">
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Compu: las fotos bajan a la izquierda y la ficha queda fija a la derecha.
          Celu: la primera foto, la ficha y después el resto, una abajo de la otra. */}
      {primera && <div className="fotos uno">{foto(primera, 0)}</div>}

      <div className="info">
        <div>
          {c.barrioNombre && <p className="rotulo">{c.barrioNombre}</p>}
          <h2>{c.nombre}</h2>
        </div>
        <div>
          <p className="precio" style={{ margin: 0 }}>
            {c.precio}
          </p>
          {c.estado && (
            <p className={`est ${c.estado.tipo === 'obra' ? 'obra' : ''}`}>
              <i aria-hidden="true" />
              {c.estado.label}
            </p>
          )}
        </div>

        <div className="acc solo-compu">
          <HausingWhatsLink mensaje={mensaje} propertyId={c.id} titulo={c.titulo} className="btn claro">
            Consultar
          </HausingWhatsLink>
        </div>

        {c.ficha.length > 0 && (
          <dl className="ficha">
            {c.ficha.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}

        {c.barrioNombre && (
          <div className="elbarrio">
            <strong>{c.barrioNombre}</strong>
            {c.barrioHref && <Link href={c.barrioHref}>Conocer el barrio</Link>}
          </div>
        )}

        <Link href={`/propiedades/${c.slug}`} className="btn vidrio">
          Ficha completa <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {resto.length > 0 && <div className="fotos resto">{resto.map((src, i) => foto(src, i + 1))}</div>}

      <div className="pie-celu solo-celu">
        <HausingWhatsLink mensaje={mensaje} propertyId={c.id} titulo={c.titulo} className="btn claro">
          Consultar
        </HausingWhatsLink>
      </div>
    </>
  )
}
