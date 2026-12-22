'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { ChevronDown, Phone } from 'lucide-react'
import Image from '@/components/Imagen'
import { trackEvent } from '@/lib/analytics'
import { NIVEL_LABEL, type Colegio, type NivelColegio } from '@/data/colegios-funes'

const Mapa = dynamic(() => import('./MapaColegiosClient'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-gray-100 text-sm text-gray-600">Cargando mapa…</div>,
})

export interface PropiedadCerca { href: string; titulo: string; precio: string; foto: string | null; distancia: string }
export type ColegioConCerca = Colegio & {
  barrios: { href: string; nombre: string; distancia: string }[]
  propiedades: PropiedadCerca[]
}

type Gestion = 'todos' | 'privado' | 'publico'
type Nivel = 'todos' | 'jardin' | 'primaria' | 'secundaria'

const GESTIONES: [Gestion, string][] = [['todos', 'Todos'], ['privado', 'Privados'], ['publico', 'Públicos']]
const NIVELES: [Nivel, string][] = [['todos', 'Todos'], ['jardin', 'Jardín'], ['primaria', 'Primaria'], ['secundaria', 'Secundaria']]

function Opciones<T extends string>({ rotulo, opciones, valor, onCambio }: { rotulo: string; opciones: [T, string][]; valor: T; onCambio: (v: T) => void }) {
  return (
    <div role="group" aria-label={rotulo} className="flex flex-wrap gap-1.5 sm:gap-2">
      {opciones.map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={valor === v}
          onClick={() => onCambio(v)}
          className={`min-h-[44px] rounded-full px-3 text-[14px] sm:px-4 sm:text-[15px] font-semibold transition-colors ${valor === v ? 'bg-[#17613C] text-white' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

const niveles = (ns: NivelColegio[]) => ns.map((n) => NIVEL_LABEL[n]).join(' · ')

export default function ExploradorColegios({ colegios }: { colegios: ColegioConCerca[] }) {
  const [gestion, setGestion] = useState<Gestion>('todos')
  const [nivel, setNivel] = useState<Nivel>('todos')
  const [activo, setActivo] = useState<string>()

  const visibles = colegios.filter((c) => (gestion === 'todos' || c.gestion === gestion) && (nivel === 'todos' || c.niveles.includes(nivel)))
  const grupos = [
    { titulo: 'Privados', color: '#17613C', lista: visibles.filter((c) => !c.fuera && c.gestion === 'privado') },
    { titulo: 'Públicos', color: '#2d5a8a', lista: visibles.filter((c) => !c.fuera && c.gestion === 'publico') },
    { titulo: 'Cerca, fuera de Funes', color: '#6b7280', lista: visibles.filter((c) => c.fuera) },
  ].filter((g) => g.lista.length)

  function elegir(id: string, desde: 'lista' | 'mapa') {
    const abrir = desde === 'mapa' || id !== activo
    setActivo(abrir ? id : undefined)
    if (!abrir) return
    trackEvent('colegio_elegido', { colegio: id, desde })
    if (desde === 'mapa') {
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      requestAnimationFrame(() => document.getElementById(`colegio-${id}`)?.scrollIntoView({ block: 'center', behavior: suave ? 'smooth' : 'auto' }))
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:gap-8">
        <Opciones rotulo="Privado o público" opciones={GESTIONES} valor={gestion} onCambio={setGestion} />
        <Opciones rotulo="Nivel" opciones={NIVELES} valor={nivel} onCambio={setNivel} />
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="relative z-0 h-[320px] overflow-hidden rounded-2xl lg:sticky lg:top-24 lg:order-2 lg:h-[calc(100vh-140px)]">
          <Mapa colegios={visibles} activo={activo} onElegir={(id) => elegir(id, 'mapa')} />
        </div>

        <div>
          {grupos.map(({ titulo, color, lista }) => (
            <section key={titulo} className="mb-10">
              <h2 className="text-xl font-bold text-gray-900" style={{ fontFamily: 'var(--font-raleway)' }}>
                {/* El mismo color que su pin en el mapa. */}
                <span aria-hidden className="mr-2 inline-block h-3 w-3 rounded-full" style={{ background: color }} />
                {titulo} <span className="font-numeric font-normal text-gray-600">{lista.length}</span>
              </h2>
              <ul className="mt-2 divide-y divide-gray-200">
                {lista.map((c) => {
                  const abierto = c.id === activo
                  return (
                    <li key={c.id} id={`colegio-${c.id}`}>
                      <h3>
                        <button type="button" aria-expanded={abierto} aria-controls={`detalle-${c.id}`} onClick={() => elegir(c.id, 'lista')} className="flex w-full items-center justify-between gap-4 py-4 text-left">
                          <span>
                            <span className="block text-[17px] font-bold text-gray-900">{c.nombre}</span>
                            <span className="mt-0.5 block text-[15px] text-gray-700">{niveles(c.niveles)}</span>
                            <span className="mt-0.5 block text-[15px] text-gray-600">{c.direccion}{c.fuera ? `, ${c.fuera}` : ''}</span>
                          </span>
                          <ChevronDown aria-hidden className={`h-5 w-5 shrink-0 text-gray-500 transition-transform ${abierto ? 'rotate-180' : ''}`} />
                        </button>
                      </h3>
                      <div id={`detalle-${c.id}`} hidden={!abierto} className="pb-6">
                        <p className="text-[15px] text-gray-600">{c.numeros}</p>
                        {c.nota && <p className="mt-1 text-[15px] text-gray-700">{c.nota}</p>}
                        {c.telefono && (
                          <a href={`tel:+54${c.telefono.replace(/\D/g, '').slice(1)}`} className="font-numeric inline-flex min-h-[44px] items-center gap-2 text-[15px] font-semibold text-[#17613C]">
                            <Phone aria-hidden className="h-4 w-4" /> {c.telefono}
                          </a>
                        )}
                        {c.barrios.length > 0 && (
                          <p className="mt-2 text-[15px] leading-relaxed text-gray-700">
                            Barrios privados más cercanos:{' '}
                            {c.barrios.map((b, i) => (
                              <span key={b.href}>
                                {i > 0 && ', '}
                                <Link href={b.href} className="font-semibold text-[#17613C] hover:underline">{b.nombre}</Link> <span className="font-numeric">({b.distancia})</span>
                              </span>
                            ))}
                          </p>
                        )}
                        {c.propiedades.length > 0 && (
                          <>
                            <p className="mt-4 text-[15px] font-bold text-gray-900">En venta cerca</p>
                            <ul className="mt-2 space-y-3">
                              {c.propiedades.map((p) => (
                                <li key={p.href}>
                                  <Link href={p.href} prefetch={false} className="group flex gap-4">
                                    <span className="relative h-[72px] w-24 shrink-0 overflow-hidden rounded-lg bg-gray-100">
                                      {p.foto && <Image src={p.foto} alt="" fill className="object-cover" sizes="96px" />}
                                    </span>
                                    <span className="min-w-0">
                                      <span className="line-clamp-2 text-[15px] leading-snug text-gray-900 group-hover:underline">{p.titulo}</span>
                                      <span className="font-numeric mt-0.5 block text-[15px] font-bold text-gray-900">{p.precio} <span className="font-normal text-gray-600">a {p.distancia}</span></span>
                                    </span>
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
          {!grupos.length && <p className="text-gray-700">No hay colegios con esa combinación.</p>}
        </div>
      </div>
    </div>
  )
}
