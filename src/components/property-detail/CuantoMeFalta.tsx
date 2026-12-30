'use client'

// "SI VENDO LA MÍA, ¿CUÁNTO ME FALTA?" (David, 30-dic-2026: "la página te va
// llevando a conocer el valor de la tuya, y si no, te la tasamos rápidamente").
// Debajo del precio de la ficha: la persona cuenta de su propiedad (barrio,
// metros, antigüedad), ve cuánto le faltaría para esta y, ahí mismo, pide que se
// la tase un corredor. El número es el de /tasar (misma cuenta, mismos barrios);
// donde Hilo dice que no se da número, no se inventa: queda el pedido.
// Lo que cargó queda en este navegador: en la próxima ficha el botón ya le dice
// cuánto le falta, sin volver a escribir nada.

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, Home, X } from 'lucide-react'
import PedidoTasacion from '@/components/tasador/PedidoTasacion'
import { useHoja } from '@/hooks/useHoja'
import { trackEvent } from '@/lib/analytics'
import { anotarPaso } from '@/lib/pauta-paso'
import { cuantoFalta, rangoEnPalabras } from '@/lib/tasador/cuanto-falta'
import { EDADES, estimar, resultado, tramoEdad, type Resultado } from '@/lib/tasador/estimar'
import { HILO_DE, TEXTO_TIPO, TIPOS_TASAR, filtrarOpciones, sugeridas, tieneDatos, type OpcionTasar, type TipoTasar } from '@/lib/tasador/opciones'
import type { ModeloTasador } from '@/lib/tasador/tipos'

type Datos = { opciones: OpcionTasar[]; modelo: Pick<ModeloTasador, 'curvaEdad' | 'beta'> }
type Mia = { tipo: TipoTasar; clave: string; m2: string; lote: string; edad: number | null; m2Propio: boolean; edadPropia: boolean }
type Guardada = { mia: Mia; valor: { valor: number; desde: number; hasta: number }; dia: number }

const ACENTO = 'var(--theme-accent, #1A5C38)'
const CLAVE = 'si-la-mia'
/** Pasado un mes el número pudo cambiar: se vuelve a preguntar. */
const VENCE_MS = 30 * 24 * 60 * 60 * 1000
const EDAD_CORTA = ['Hasta 2 años', '3 a 10', '11 a 20', '21 a 35', 'Más de 35']

const usd = (x: number) => `USD ${x.toLocaleString('es-AR')}`
const soloNumero = (s: string) => s.replace(/\D/g, '').slice(0, 6)
const lugarDe = (o: OpcionTasar) => (o.esCiudad ? o.ciudad : o.nombre)

function leerGuardada(): Guardada | null {
  try {
    const g = JSON.parse(window.localStorage.getItem(CLAVE) ?? 'null') as Guardada | null
    if (!g?.mia?.clave || !(g.valor?.valor > 0) || Date.now() - g.dia > VENCE_MS) return null
    return g
  } catch {
    return null
  }
}

function guardar(mia: Mia, r: Resultado): void {
  try {
    const g: Guardada = { mia, valor: { valor: r.valor, desde: r.desde, hasta: r.hasta }, dia: Date.now() }
    window.localStorage.setItem(CLAVE, JSON.stringify(g))
  } catch {
    /* sin almacenamiento: se vuelve a preguntar */
  }
}

/** Cambió a un lugar sin número: el botón no puede seguir mostrando el anterior. */
function olvidar(): void {
  try {
    window.localStorage.removeItem(CLAVE)
  } catch {
    /* sin almacenamiento no había nada guardado */
  }
}

// Una sola vez por visita, y recién cuando alguien abre la hoja.
let pedido: Promise<Datos> | null = null
function traerDatos(): Promise<Datos> {
  pedido ??= fetch('/api/tasacion/opciones')
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return (await res.json()) as Datos
    })
    .catch((e) => {
      pedido = null
      throw e
    })
  return pedido
}

const VACIA: Mia = { tipo: 'casa', clave: '', m2: '', lote: '', edad: null, m2Propio: false, edadPropia: false }

type Props = {
  propertyId: number
  /** Precio de venta en dólares de la ficha. */
  precio: number
  /** "Esta casa", "Este lote"… */
  esta: string
  /** Cómo la ve el corredor en el pedido: título y precio. */
  titulo: string
}

export default function CuantoMeFalta({ propertyId, precio, esta, titulo }: Props) {
  const [abierta, setAbierta] = useState(false)
  const [guardada, setGuardada] = useState<Guardada | null>(null)
  const boton = useRef<HTMLButtonElement>(null)

  useEffect(() => setGuardada(leerGuardada()), [])

  const cerrar = useCallback(() => {
    setAbierta(false)
    setGuardada(leerGuardada())
    boton.current?.focus({ preventScroll: true })
  }, [])

  const f = guardada ? cuantoFalta(precio, guardada.valor) : null
  return (
    <>
      <button
        ref={boton}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setAbierta(true)
          trackEvent('cuanto_me_falta_abre', { propiedad: propertyId })
        }}
        className="mt-3 inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border px-4 text-left text-[15px] font-semibold transition-colors hover:bg-[var(--theme-tint,#EAF3EE)]"
        style={{ borderColor: ACENTO, color: ACENTO, fontFamily: "var(--font-raleway, 'Raleway'), system-ui, sans-serif" }}
      >
        <Home className="h-4 w-4 flex-none" aria-hidden="true" />
        {!f ? (
          'Si vendo la mía, ¿cuánto me falta?'
        ) : f.caso === 'falta' ? (
          <span>
            Si vendo la mía, me faltan <span className="font-numeric whitespace-nowrap">{usd(f.monto)}</span>
          </span>
        ) : (
          'Si vendo la mía, me alcanza'
        )}
      </button>
      {abierta && createPortal(<Hoja propertyId={propertyId} precio={precio} esta={esta} titulo={titulo} inicial={guardada?.mia ?? null} onClose={cerrar} />, document.body)}
    </>
  )
}

function Hoja({ propertyId, precio, esta, titulo, inicial, onClose }: Props & { inicial: Mia | null; onClose: () => void }) {
  const [datos, setDatos] = useState<Datos | null>(null)
  const [fallo, setFallo] = useState(false)
  const [mia, setMia] = useState<Mia>(inicial ?? VACIA)
  const [paso, setPaso] = useState<'datos' | 'respuesta'>(inicial ? 'respuesta' : 'datos')
  const [texto, setTexto] = useState('')
  const [eligiendo, setEligiendo] = useState(!inicial)
  const [tocado, setTocado] = useState(false)
  const hoja = useRef<HTMLDivElement>(null)
  const cuerpo = useRef<HTMLDivElement>(null)
  const buscador = useRef<HTMLInputElement>(null)
  const ids = { titulo: useId(), buscar: useId(), lista: useId(), m2: useId(), lote: useId() }
  useHoja(hoja, onClose)

  const cargar = useCallback(() => {
    setFallo(false)
    traerDatos()
      .then(setDatos)
      .catch(() => setFallo(true))
  }, [])
  useEffect(cargar, [cargar])

  const { tipo } = mia
  const t = TEXTO_TIPO[tipo]
  const zona = useMemo(() => {
    const o = datos?.opciones.find((x) => x.clave === mia.clave)
    return o && tieneDatos(o, tipo) ? o : null
  }, [datos, mia.clave, tipo])
  const p = zona?.params[tipo] ?? null
  const metros = Number(mia.m2) || 0
  // El terreno se pregunta solo donde mueve el valor: uno cargado antes, en otro barrio, no viaja.
  const pideTerreno = tipo === 'casa' && !!zona?.mixto && p?.tierraM2 != null
  const lote = pideTerreno ? Number(mia.lote) || null : null
  const r = useMemo(() => {
    if (!datos || !zona || !p?.daNumero || !(metros > 0)) return null
    const ant = tipo === 'lote' || mia.edad == null ? null : EDADES[mia.edad].anios
    return resultado(estimar({ tipo: HILO_DE[tipo], m2: metros, lote, ant }, p, datos.modelo, zona.mixto), p.error)
  }, [datos, zona, p, metros, lote, tipo, mia.edad])

  // La propiedad guardada ya no está en la lista (cambió el barrio en Hilo): a cargarla de nuevo.
  useEffect(() => {
    if (datos && paso === 'respuesta' && !zona) {
      setPaso('datos')
      setEligiendo(true)
    }
  }, [datos, paso, zona])

  // Cada paso arranca desde arriba y el lector de pantalla lee el título nuevo.
  useEffect(() => {
    cuerpo.current?.scrollTo({ top: 0 })
  }, [paso])

  // Sin escribir nada, solo las tres ciudades: los barrios con más avisos son todos de
  // Rosario y no orientan a nadie.
  const ORDEN = ['Funes', 'Roldán', 'Rosario']
  const lista = !datos
    ? []
    : texto.trim()
      ? filtrarOpciones(datos.opciones, tipo, texto, 6)
      : sugeridas(datos.opciones, tipo, 0).sort((a, b) => ORDEN.indexOf(a.nombre) - ORDEN.indexOf(b.nombre))

  const elegir = (o: OpcionTasar) => {
    const po = o.params[tipo]
    setMia((x) => ({
      ...x,
      clave: o.clave,
      // Los metros y la antigüedad típicos del barrio quedan puestos: se cambian si hace falta.
      m2: x.m2Propio ? x.m2 : po ? String(po.m2Tipico) : '',
      edad: x.edadPropia ? x.edad : po?.antTipica != null ? tramoEdad(po.antTipica) : null,
    }))
    setTexto('')
    setEligiendo(false)
    buscador.current?.blur()
  }
  const cambiarTipo = (x: TipoTasar) => {
    if (x === tipo) return
    const po = zona && tieneDatos(zona, x) ? zona.params[x] : null
    setMia({ ...VACIA, tipo: x, clave: po ? zona!.clave : '', m2: po ? String(po.m2Tipico) : '', edad: po?.antTipica != null ? tramoEdad(po.antTipica) : null })
    if (!po) setEligiendo(true)
  }

  const ver = (e: React.FormEvent) => {
    e.preventDefault()
    setTocado(true)
    if (!zona) {
      setEligiendo(true)
      requestAnimationFrame(() => buscador.current?.focus())
      return
    }
    if (p?.daNumero && !(metros > 0)) {
      document.getElementById(ids.m2)?.focus()
      return
    }
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    if (r) guardar(mia, r)
    else olvidar()
    setPaso('respuesta')
    trackEvent('cuanto_me_falta_ve', { propiedad: propertyId, barrio: zona.nombre, tipo, con_numero: r ? 'si' : 'no' })
    // Hilo lo cuenta como un valor calculado del tasador, con el modo aparte.
    if (r) anotarPaso('tasador_valor', { barrio: zona.nombre, tipo, modo: 'comprar' })
  }

  const f = r ? cuantoFalta(precio, r) : null
  const cargando = !datos && !fallo
  const lugar = zona ? lugarDe(zona) : ''

  return (
    <div className="fixed inset-0 z-[10050] flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-labelledby={ids.titulo}>
      <div aria-hidden="true" className="cmf-velo absolute inset-0 bg-black/45" onClick={onClose} />
      <div
        ref={hoja}
        tabIndex={-1}
        className="cmf-hoja relative flex w-full flex-col overflow-hidden rounded-t-[28px] outline-none md:w-[500px] md:rounded-[28px]"
        style={{ background: 'var(--theme-surface, #fff)', color: 'var(--foreground, #121A15)', boxShadow: '0 -12px 40px rgba(0,0,0,.18)' }}
      >
        <div className="flex flex-none items-center justify-between gap-3 pl-6 pr-3 pt-4">
          {paso === 'respuesta' ? (
            <button type="button" onClick={() => setPaso('datos')} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-[#5B6B62]">
              <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" /> Cambiar los datos
            </button>
          ) : (
            <h2 id={ids.titulo} className="font-raleway text-[23px] font-extrabold tracking-tight text-[#121A15]">
              Contanos de la tuya
            </h2>
          )}
          <button type="button" onClick={onClose} aria-label="Cerrar" className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full text-[#5B6B62]">
            <X className="h-[22px] w-[22px]" aria-hidden="true" />
          </button>
        </div>

        <div ref={cuerpo} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-3">
          {paso === 'datos' ? (
            <form onSubmit={ver} noValidate>
              <div role="group" aria-label="Qué tenés" className="flex gap-2">
                {TIPOS_TASAR.map((x) => (
                  <Pastilla key={x} activa={tipo === x} onClick={() => cambiarTipo(x)}>
                    {TEXTO_TIPO[x].corto}
                  </Pastilla>
                ))}
              </div>

              <label htmlFor={ids.buscar} className="mt-5 block text-[15px] font-semibold text-[#3C4A42]">
                ¿Dónde está?
              </label>
              {zona && !eligiendo ? (
                <button
                  type="button"
                  onClick={() => {
                    setEligiendo(true)
                    requestAnimationFrame(() => buscador.current?.focus())
                  }}
                  className="mt-2 flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl bg-[#F3F7F4] px-4 text-left"
                >
                  <span className="min-w-0 truncate text-[17px] font-bold text-[#121A15]">
                    {zona.esCiudad ? zona.etiqueta : zona.nombre}
                    {!zona.esCiudad && <span className="font-medium text-[#5B6B62]"> · {zona.ciudad}</span>}
                  </span>
                  <span className="flex-none text-[15px] font-semibold text-[#5B6B62]">Cambiar</span>
                </button>
              ) : (
                <>
                  <input
                    ref={buscador}
                    id={ids.buscar}
                    type="text"
                    value={texto}
                    onChange={(e) => setTexto(e.target.value.slice(0, 60))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && lista[0]) {
                        e.preventDefault()
                        elegir(lista[0])
                      }
                    }}
                    placeholder="Escribí tu barrio"
                    autoComplete="off"
                    enterKeyHint="search"
                    role="combobox"
                    aria-expanded
                    aria-controls={ids.lista}
                    aria-autocomplete="list"
                    className="mt-2 h-[54px] w-full rounded-2xl bg-[#F3F7F4] px-4 text-[17px] font-semibold text-[#121A15] outline-none placeholder:font-medium placeholder:text-[#6B766E] focus:ring-2 focus:ring-[#17613C]"
                  />
                  {fallo ? (
                    <p role="alert" className="mt-3 text-[15px] text-[#3C4A42]">
                      No pudimos cargar los barrios.{' '}
                      <button type="button" onClick={cargar} className="min-h-11 font-bold text-[#17613C]">
                        Probar de nuevo
                      </button>
                    </p>
                  ) : cargando ? (
                    <p role="status" className="mt-3 text-[15px] text-[#5B6B62]">
                      Cargando los barrios…
                    </p>
                  ) : (
                    <>
                      {!texto.trim() && <p className="mt-3 text-[15px] text-[#5B6B62]">O elegí la ciudad:</p>}
                      <ul id={ids.lista} role="listbox" aria-label="Barrios" className="mt-1">
                        {lista.map((o) => (
                          <li key={o.clave} role="option" aria-selected={mia.clave === o.clave}>
                            <button type="button" onClick={() => elegir(o)} className="flex min-h-12 w-full items-center px-4 text-left text-[16px] font-semibold text-[#121A15]">
                              <span className="min-w-0 truncate">
                                {o.esCiudad ? o.etiqueta : o.nombre}
                                {!o.esCiudad && <span className="font-medium text-[#5B6B62]"> · {o.ciudad}</span>}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                      {!!texto.trim() && !lista.length && <p className="mt-2 text-[15px] text-[#3C4A42]">No lo tenemos en la lista. Probá con la ciudad: Funes, Roldán o Rosario.</p>}
                      {tocado && !zona && !texto.trim() && <p className="mt-2 text-[14px] font-semibold text-[#C2410C]">Elegí el barrio o la ciudad.</p>}
                    </>
                  )}
                </>
              )}

              {zona && !eligiendo && (
                <>
                  <div className={pideTerreno ? 'mt-5 grid grid-cols-2 gap-3' : 'mt-5'}>
                    <Metros id={ids.m2} etiqueta={tipo === 'lote' ? 'Metros del lote' : 'Metros cubiertos'} valor={mia.m2} ejemplo={p ? String(p.m2Tipico) : ''} onChange={(v) => setMia((x) => ({ ...x, m2: v, m2Propio: true }))} />
                    {pideTerreno && (
                      <Metros id={ids.lote} etiqueta="Metros del terreno" valor={mia.lote} ejemplo={p?.loteTipico ? String(p.loteTipico) : ''} onChange={(v) => setMia((x) => ({ ...x, lote: v }))} />
                    )}
                  </div>
                  {tocado && p?.daNumero && !(metros > 0) && <p className="mt-2 text-[14px] font-semibold text-[#C2410C]">Poné los metros, aunque sea aproximado.</p>}

                  {tipo !== 'lote' && (
                    <fieldset className="mt-5">
                      <legend className="text-[15px] font-semibold text-[#3C4A42]">Antigüedad</legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {EDADES.map((x) => (
                          <Pastilla key={x.id} activa={mia.edad === x.id} etiqueta={x.texto} onClick={() => setMia((y) => ({ ...y, edad: x.id, edadPropia: true }))}>
                            {EDAD_CORTA[x.id]}
                          </Pastilla>
                        ))}
                      </div>
                    </fieldset>
                  )}

                  <button type="submit" className="si-tap mt-7 inline-flex h-[54px] w-full items-center justify-center rounded-2xl bg-[#17613C] px-6 text-[17px] font-bold text-white">
                    Ver cuánto me falta
                  </button>
                </>
              )}
            </form>
          ) : !datos ? (
            <p id={ids.titulo} role="status" className="py-10 text-center text-[16px] text-[#5B6B62]">
              {fallo ? 'No pudimos hacer la cuenta. Cerrá y probá de nuevo.' : 'Haciendo la cuenta…'}
            </p>
          ) : zona ? (
            <>
              {f && r ? (
                <>
                  <h2 id={ids.titulo} className="text-[17px] font-semibold text-[#5B6B62]">
                    {f.caso === 'falta' ? 'Te faltarían alrededor de' : f.monto > 0 ? 'Te alcanza, y te quedarían alrededor de' : 'Vendiendo la tuya'}
                    <span className="font-numeric mt-1 block text-[42px] font-bold leading-[1.1] tracking-tight text-[#121A15]">{f.monto > 0 ? usd(f.monto) : 'Te alcanza'}</span>
                  </h2>
                  <p className="mt-2 text-[15.5px] leading-snug text-[#5B6B62]">{rangoEnPalabras(f)}</p>
                  <div aria-hidden="true" className="mt-5 h-8 overflow-hidden rounded-xl" style={{ background: 'color-mix(in srgb, currentColor 14%, transparent)' }}>
                    <div className="cmf-barra h-full bg-[#17613C]" style={{ width: `${Math.min(100, Math.round((r.valor / precio) * 100))}%` }} />
                  </div>
                  <dl className="mt-4 space-y-2.5 text-[16.5px]">
                    <Renglon verde texto={`La tuya, en ${lugar}`} valor={usd(r.valor)} />
                    <Renglon texto={esta} valor={usd(precio)} />
                  </dl>
                </>
              ) : (
                <>
                  <h2 id={ids.titulo} className="font-raleway text-[23px] font-extrabold leading-tight tracking-tight text-[#121A15]">
                    En {lugar} preferimos mirarla antes de darte un número
                  </h2>
                  <p className="mt-2 text-[16px] leading-relaxed text-[#3C4A42]">
                    {(p?.n ?? 0) < 10 ? `Hay ${tipo === 'casa' ? 'pocas' : 'pocos'} ${t.plural} ${t.publicadas} para calcularlo sin errar.` : `Los precios de ${t.plural} ahí son muy distintos entre sí.`}
                  </p>
                </>
              )}
              <PedidoTasacion
                modo="comprar"
                tipo={tipo}
                zona={zona}
                m2={mia.m2Propio && metros > 0 ? metros : null}
                lote={lote}
                antiguedad={tipo !== 'lote' && mia.edadPropia && mia.edad != null ? EDADES[mia.edad].texto : null}
                rango={r ? { desde: r.desde, hasta: r.hasta } : null}
                avisos={p?.n ?? 0}
                mirando={`${titulo} (${usd(precio)})`}
                abiertoDeEntrada={!r}
                onSinBarrio={() => setPaso('datos')}
              />
              {r && <p className="mt-4 text-center text-[13.5px] leading-snug text-[#5B6B62]">Valor de referencia de lo publicado hoy en la zona. No incluye gastos de escritura ni honorarios.</p>}
            </>
          ) : null}
        </div>
      </div>
      <style
        dangerouslySetInnerHTML={{
          __html: `
@keyframes cmf-velo{from{opacity:0}to{opacity:1}}
@keyframes cmf-sube{from{transform:translateY(100%)}to{transform:none}}
@keyframes cmf-aparece{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:none}}
@keyframes cmf-barra{from{width:0}}
.cmf-velo{animation:cmf-velo 220ms ease-out}
.cmf-hoja{max-height:92vh;max-height:92dvh;animation:cmf-sube 260ms cubic-bezier(.2,.9,.3,1)}
.cmf-barra{animation:cmf-barra 700ms cubic-bezier(.2,.8,.2,1) 120ms backwards}
@media (min-width:768px){.cmf-hoja{max-height:88vh;animation:cmf-aparece 200ms ease-out}}
@media (prefers-reduced-motion:reduce){.cmf-velo,.cmf-hoja,.cmf-barra{animation:none}}`,
        }}
      />
    </div>
  )
}

function Pastilla({ activa, etiqueta, onClick, children }: { activa: boolean; etiqueta?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={activa} aria-label={etiqueta} onClick={onClick} className={`min-h-11 rounded-full px-4 text-[15px] font-semibold transition-colors ${activa ? 'bg-[#17613C] text-white' : 'bg-[#F3F7F4] text-[#3C4A42]'}`}>
      {children}
    </button>
  )
}

function Metros({ id, etiqueta, valor, ejemplo, onChange }: { id: string; etiqueta: string; valor: string; ejemplo: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="block text-[15px] font-semibold text-[#3C4A42]">
        {etiqueta}
      </label>
      <div className="relative mt-2">
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={valor}
          placeholder={ejemplo}
          onChange={(e) => onChange(soloNumero(e.target.value))}
          className="font-numeric h-[54px] w-full rounded-2xl bg-[#F3F7F4] pl-4 pr-12 text-[18px] font-semibold text-[#121A15] outline-none placeholder:font-medium placeholder:text-[#6B766E] focus:ring-2 focus:ring-[#17613C]"
        />
        <span aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[16px] font-medium text-[#5B6B62]">
          m²
        </span>
      </div>
    </div>
  )
}

function Renglon({ texto, valor, verde = false }: { texto: string; valor: string; verde?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex min-w-0 items-center gap-2.5 font-medium text-[#121A15]">
        <span aria-hidden="true" className={`h-3 w-3 flex-none rounded-full ${verde ? 'bg-[#17613C]' : ''}`} style={verde ? undefined : { background: 'color-mix(in srgb, currentColor 26%, transparent)' }} />
        <span className="leading-snug">{texto}</span>
      </dt>
      <dd className="font-numeric flex-none font-semibold text-[#121A15]">{valor}</dd>
    </div>
  )
}
