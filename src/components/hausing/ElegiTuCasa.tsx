'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, X } from 'lucide-react'
import Image from '@/components/Imagen'
import HausingWhatsLink from './HausingWhatsLink'

// "Elegí tu casa": las casas de Hausing a la vista, filtradas por barrio, y cada
// una se abre con un toque (fotos + ficha + consultar) sin salir de la página.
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

export default function ElegiTuCasa({ casas }: { casas: CasaHausing[] }) {
  const [barrio, setBarrio] = useState<string | null>(null)
  const [abierta, setAbierta] = useState<CasaHausing | null>(null)
  const hoja = useRef<HTMLDialogElement>(null)

  const barrios = Array.from(
    new Map(casas.filter(c => c.barrioKey).map(c => [c.barrioKey!, c.barrioNombre!])).entries(),
  )
  const visibles = barrio ? casas.filter(c => c.barrioKey === barrio) : casas

  const abrir = useCallback((c: CasaHausing, conHistorial = true) => {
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

  return (
    <>
      {barrios.length > 1 && (
        <div className="filtros" role="group" aria-label="Filtrar por barrio">
          <button type="button" aria-pressed={barrio === null} onClick={() => setBarrio(null)}>
            Todas<small>{casas.length}</small>
          </button>
          {barrios.map(([key, nombre]) => (
            <button key={key} type="button" aria-pressed={barrio === key} onClick={() => setBarrio(key)}>
              {nombre}
              <small>{casas.filter(c => c.barrioKey === key).length}</small>
            </button>
          ))}
        </div>
      )}

      <ul className="casas">
        {visibles.map(c => (
          <li key={c.id}>
            {/* Link real a la ficha (Google, abrir en otra pestaña); el toque normal abre la casa acá. */}
            <a
              href={`/propiedades/${c.slug}`}
              className="casa"
              onClick={e => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
                e.preventDefault()
                abrir(c)
              }}
            >
              <span className="casa-foto">
                {c.fotos[0] && (
                  <Image
                    src={c.fotos[0]}
                    alt={`${c.nombre}${c.barrioNombre ? `, ${c.barrioNombre}` : ''}`}
                    fill
                    sizes="(max-width:640px) 100vw, (max-width:980px) 50vw, 380px"
                  />
                )}
                {c.estado && (
                  <span className={`estado ${c.estado.tipo === 'obra' ? 'obra' : ''}`}>
                    <i aria-hidden="true" />
                    {c.estado.label}
                  </span>
                )}
                {c.fotos.length > 1 && (
                  <span className="nfotos">
                    <span className="num">{c.fotos.length}</span> fotos
                  </span>
                )}
              </span>
              <span className="casa-txt">
                {c.barrioNombre && <span className="rotulo">{c.barrioNombre}</span>}
                <strong className="nombre">{c.nombre}</strong>
                <span className="datos">
                  {c.resumen.map(([valor, etiqueta]) => (
                    <span key={etiqueta}>
                      <b>{valor}</b> {etiqueta}
                    </span>
                  ))}
                </span>
                <span className="casa-pie">
                  <span className="precio">{c.precio}</span>
                  <span className="ver">Ver la casa</span>
                </span>
              </span>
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
            <span className={`est ${c.estado.tipo === 'obra' ? 'obra' : ''}`}>
              <i aria-hidden="true" />
              {c.estado.label}
            </span>
          )}
        </div>

        <div className="acc solo-compu">
          <HausingWhatsLink mensaje={mensaje} propertyId={c.id} titulo={c.titulo} className="btn wa">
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

        <Link href={`/propiedades/${c.slug}`} className="btn sec">
          Ficha completa <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {resto.length > 0 && <div className="fotos resto">{resto.map((src, i) => foto(src, i + 1))}</div>}

      <div className="pie-celu solo-celu">
        <HausingWhatsLink mensaje={mensaje} propertyId={c.id} titulo={c.titulo} className="btn wa">
          Consultar
        </HausingWhatsLink>
      </div>
    </>
  )
}
