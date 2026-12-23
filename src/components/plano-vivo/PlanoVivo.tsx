'use client'

// El barrio en grande, con cada lote disponible pintado sobre su lugar real y
// su cartel (número, superficie y precio). Se arrastra, se acerca y se toca.
// Celu: el plano arriba y las tarjetas abajo; al pasar una tarjeta, el plano
// va solo hasta ese lote. Compu: el plano ocupa todo y la tarjeta se abre al costado.

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Car, Footprints, LayoutGrid, Minus, Plus, Ruler, Scan, X } from 'lucide-react'
import Image from '@/components/Imagen'
import CompartirPagina from '@/components/CompartirPagina'
import { trackEvent } from '@/lib/analytics'
import { haptico } from '@/lib/haptico'
import { agrupar, ubicarCarteles, type Caja, type Desvio, type Grupo } from '@/lib/plano-vivo/carteles'
import { VISTA_LISTA } from '@/lib/plano-vivo/buscar'
import { metros } from '@/lib/plano-vivo/medidas'
import LoteConMedidas from './LoteConMedidas'
import LineaRecorrido from './LineaRecorrido'
import type { ItemPlano, PlanoBarrioVivo, Recorrido } from '@/lib/plano-vivo/tipos'

const VERDE = '#17613C'
const NARANJA = '#F0560A'
const POPPINS = "var(--font-poppins, 'Poppins'), system-ui, sans-serif"
const RALEWAY = "var(--font-raleway, 'Raleway'), system-ui, sans-serif"
const K_MAX = 7
const ANCHO_TARJETA = 340
/** Con menos alto que esto (celu acostado, ventana baja) la tarjeta va apaisada. */
const ALTO_BAJO = 630
const volverA = (slug: string) => `plano-vivo:${slug}`

interface Vista { k: number; x: number; y: number }
interface Medida { w: number; h: number }

const limitar = (n: number, a: number, b: number) => Math.min(Math.max(n, a), b)

/** Caja en px de cada lote pintado, respecto del centro del grupo (mínimo, el punto). */
function cajasDe(g: Grupo, k: number): Caja[] {
  return g.items.flatMap((i) => i.contornos.map((c) => {
    const xs = c.map((p) => (p[0] - g.cx) * k), ys = c.map((p) => (p[1] - g.cy) * k)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    // Los lotes van girados: su caja sobra en las puntas, se achica un poco.
    const w = Math.max(26, (x1 - x0) * 0.85), h = Math.max(26, (y1 - y0) * 0.85)
    return { x: (x0 + x1 - w) / 2, y: (y0 + y1 - h) / 2, w, h }
  }))
}

export default function PlanoVivo({ plano }: { plano: PlanoBarrioVivo }) {
  const { items, alto } = plano
  const ubicados = useMemo(() => items.filter((i) => i.centro), [items])
  const sinUbicar = useMemo(() => items.filter((i) => !i.centro), [items])

  const lienzo = useRef<HTMLDivElement>(null)
  const tira = useRef<HTMLDivElement>(null)
  const [medida, setMedida] = useState<Medida | null>(null)
  const [vista, setVistaEstado] = useState<Vista | null>(null)
  const vistaRef = useRef<Vista | null>(null)
  const [elegido, setElegido] = useState<number | null>(null)
  const [encima, setEncima] = useState<string | null>(null)
  const [desvios, setDesvios] = useState<Record<string, Desvio>>({})
  const [quieto, setQuieto] = useState(0)
  const [grande, setGrande] = useState(false)
  const [grandeLista, setGrandeLista] = useState(false)
  /** Celu: la ficha con medidas abierta. */
  const [ficha, setFicha] = useState<number | null>(null)
  /** El camino que se está mostrando y si ya llegó al lote. `suelto`: movió el plano, vuelven los otros carteles. `ficha`: al llegar, abrir las medidas (celu). */
  const [viaje, setViaje] = useState<{ id: number; llego: boolean; ficha: boolean; suelto?: boolean } | null>(null)
  const abrir = useRef<ReturnType<typeof setTimeout>>()
  const cuadro = useRef(0)
  const movido = useRef(false)
  const tiraMandada = useRef(0)
  const medidaAnt = useRef<Medida | null>(null)
  const elegidoRef = useRef<number | null>(null)
  // Teclado: a qué cartel va el foco cuando el plano se queda quieto.
  const foco = useRef<{ id: number; desde: number } | null>(null)
  const tarjeta = useRef<HTMLElement>(null)

  const celu = !!medida && medida.w < 768
  const bajo = !!medida && !celu && medida.h < ALTO_BAJO
  /** Carteles sin superficie y con letra chica: celu parado o acostado. */
  const compacto = celu || (!!medida && medida.h < 420)
  const item = elegido != null ? items.find((i) => i.id === elegido) ?? null : null

  const setVista = useCallback((v: Vista) => {
    vistaRef.current = v
    setVistaEstado(v)
  }, [])

  // ── Encuadre ───────────────────────────────────────────────────────────
  const encuadre = useCallback((m: Medida): Vista => {
    const aire = m.w < 768 ? 10 : 22
    const k = Math.min((m.w - aire * 2) / 1000, (m.h - aire * 2) / alto)
    return { k, x: (m.w - 1000 * k) / 2, y: (m.h - alto * k) / 2 }
  }, [alto])

  const contener = useCallback((v: Vista, m: Medida): Vista => {
    const kMin = encuadre(m).k
    const k = limitar(v.k, kMin, Math.max(K_MAX, kMin))
    const eje = (pos: number, plano: number, pantalla: number) =>
      plano <= pantalla ? limitar(pos, 0, pantalla - plano) : limitar(pos, pantalla / 2 - plano, pantalla / 2)
    if (k <= kMin * 1.001) return encuadre(m)
    return { k, x: eje(v.x, 1000 * k, m.w), y: eje(v.y, alto * k, m.h) }
  }, [alto, encuadre])

  const frenar = () => cancelAnimationFrame(cuadro.current)
  const asentar = useCallback(() => setQuieto((n) => n + 1), [])

  const volar = useCallback((hasta: Vista) => {
    const desde = vistaRef.current
    const m = medida
    if (!desde || !m) return
    frenar()
    const fin = contener(hasta, m)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setVista(fin); asentar(); return }
    // Se interpola el punto del plano que está en el centro y el zoom en
    // escala logarítmica: acerca parejo, sin "latigazo".
    const c = (v: Vista) => [(m.w / 2 - v.x) / v.k, (m.h / 2 - v.y) / v.k]
    const [a, b] = [c(desde), c(fin)]
    const t0 = performance.now()
    const paso = (t: number) => {
      const p = Math.min(1, (t - t0) / 620)
      const e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2
      const k = Math.exp(Math.log(desde.k) * (1 - e) + Math.log(fin.k) * e)
      const cx = a[0] + (b[0] - a[0]) * e, cy = a[1] + (b[1] - a[1]) * e
      setVista(p === 1 ? fin : { k, x: m.w / 2 - cx * k, y: m.h / 2 - cy * k })
      if (p < 1) cuadro.current = requestAnimationFrame(paso)
      else asentar()
    }
    cuadro.current = requestAnimationFrame(paso)
  }, [medida, contener, setVista, asentar])

  useEffect(() => {
    const el = lienzo.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const m = { w: el.clientWidth, h: el.clientHeight }
      if (!m.w || !m.h) return
      setMedida((ant) => (ant && ant.w === m.w && ant.h === m.h ? ant : m))
    })
    ro.observe(el)
    return () => { ro.disconnect(); frenar() }
  }, [])

  const vistaDe = useCallback((it: ItemPlano, m: Medida): Vista => {
    const base = encuadre(m).k
    const k = limitar(Math.max(vistaRef.current?.k ?? 0, base * (m.w < 768 ? 3.4 : 2.1)), base, K_MAX)
    const ancho = m.w < 768 ? m.w : m.w - ANCHO_TARJETA - 40
    return { k, x: ancho / 2 - it.centro![0] * k, y: m.h / 2 - it.centro![1] * k }
  }, [encuadre])

  /** Todo el camino a la vista: del ingreso al lote, sin quedar abajo de la tarjeta ni del cartel de tiempos. */
  const vistaDelViaje = useCallback((it: ItemPlano, m: Medida): Vista => {
    const puntos = [...it.recorrido!.puntos, ...it.contornos.flat()]
    const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1])
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const enCelu = m.w < 768
    const [izq, der, arr, aba] = enCelu ? [44, 44, 104, 76] : [70, ANCHO_TARJETA + 80, 120, 60]
    const w = Math.max(120, m.w - izq - der), h = Math.max(120, m.h - arr - aba)
    const k = limitar(Math.min(w / Math.max(x1 - x0, 1), h / Math.max(y1 - y0, 1)), encuadre(m).k, K_MAX * 0.4)
    const y = arr + h / 2 - ((y0 + y1) / 2) * k
    // Si el plano alcanza a llenar el alto, que no quede una franja blanca.
    return { k, x: izq + w / 2 - ((x0 + x1) / 2) * k, y: alto * k >= m.h ? limitar(y, m.h - alto * k, 0) : (m.h - alto * k) / 2 }
  }, [encuadre, alto])

  const centrarTira = useCallback((id: number, suave: boolean) => {
    const el = tira.current
    const t = el?.querySelector<HTMLElement>(`[data-id="${id}"]`)
    if (!el || !t || !el.clientWidth) return
    tiraMandada.current = Date.now()
    el.scrollTo({ left: t.offsetLeft - (el.clientWidth - t.clientWidth) / 2, behavior: suave ? 'smooth' : 'auto' })
  }, [])

  // Al entrar, todo el barrio; si vuelve de una ficha, donde estaba. Si cambia
  // el tamaño (giró el celu), se conserva lo que estaba mirando.
  useEffect(() => {
    if (!medida) return
    frenar()
    const antes = medidaAnt.current
    medidaAnt.current = medida
    const v = vistaRef.current
    let id = elegidoRef.current
    if (!antes) {
      try {
        const guardado = sessionStorage.getItem(volverA(plano.slug))
        sessionStorage.removeItem(volverA(plano.slug))
        if (guardado) id = Number(guardado)
      } catch { /* sin sessionStorage: entra al barrio entero */ }
    }
    const it = id != null ? items.find((i) => i.id === id) : undefined
    if (it) {
      elegidoRef.current = it.id
      setElegido(it.id)
      centrarTira(it.id, false)
    }
    if (it?.centro) setVista(contener(vistaDe(it, medida), medida))
    else if (antes && v && v.k > encuadre(antes).k * 1.05) {
      const cx = (antes.w / 2 - v.x) / v.k, cy = (antes.h / 2 - v.y) / v.k
      setVista(contener({ k: v.k, x: medida.w / 2 - cx * v.k, y: medida.h / 2 - cy * v.k }, medida))
    } else setVista(encuadre(medida))
    asentar()
  }, [medida, encuadre, contener, vistaDe, centrarTira, setVista, asentar, items, plano.slug])

  const recordar = (id: number) => {
    try { sessionStorage.setItem(volverA(plano.slug), String(id)) } catch { /* da igual */ }
  }

  // ── Carteles ───────────────────────────────────────────────────────────
  // Se reagrupan cuando el plano queda quieto: si no, mientras se acerca
  // estarían apareciendo y desapareciendo.
  const grupos = useMemo<Grupo[]>(() => {
    const v = vistaRef.current
    return v ? agrupar(ubicados, v.k, celu ? 24 : 30) : []
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ubicados, quieto, celu])

  const tamanos = useMemo(() => {
    const out: Record<string, { w: number; h: number }> = {}
    for (const g of grupos) {
      const [a, b] = compacto ? [6.5, 6.9] : [8.4, 8.2]
      const textos = [g.nombre.length * a, g.precio.length * b, compacto || !g.superficie ? 0 : g.superficie.length * 7.4]
      out[g.clave] = { w: Math.round(Math.max(...textos) + (compacto ? 18 : 26)), h: compacto ? 40 : g.superficie ? 72 : 52 }
    }
    return out
  }, [grupos, compacto])

  const enViaje = !!viaje && viaje.id === elegido && !viaje.llego
  const tarjetaAbierta = !!item && !celu
  useEffect(() => {
    const v = vistaRef.current
    if (!v || !medida) return
    const zona: Caja = { x: 8, y: 8, w: medida.w - 16, h: medida.h - 16 }
    const [cw, ch] = celu ? [64, 60] : bajo ? [170, 64] : [64, 170]
    const obstaculos: Caja[] = [{ x: medida.w - cw, y: medida.h - ch, w: cw, h: ch }]
    if (celu) obstaculos.push({ x: 0, y: medida.h - 60, w: 150, h: 60 })
    if (tarjetaAbierta) obstaculos.push({ x: medida.w - ANCHO_TARJETA - 40, y: 0, w: ANCHO_TARJETA + 40, h: medida.h })
    // El cartel del elegido no tapa su propio camino.
    const camino = viaje && viaje.id === elegido ? item?.recorrido?.puntos ?? [] : []
    if (camino.length) obstaculos.push(celu ? { x: 0, y: 0, w: medida.w, h: 92 } : { x: 0, y: 0, w: 370, h: 100 })
    camino.slice(1).forEach((b, i) => {
      const a = camino[i]
      const n = Math.max(1, Math.ceil((Math.hypot(b[0] - a[0], b[1] - a[1]) * v.k) / 14))
      for (let j = 1; j <= n; j++)
        obstaculos.push({ x: v.x + (a[0] + ((b[0] - a[0]) * j) / n) * v.k - 5, y: v.y + (a[1] + ((b[1] - a[1]) * j) / n) * v.k - 5, w: 10, h: 10 })
    })
    setDesvios((previos) =>
      ubicarCarteles(
        grupos.map((g) => ({ clave: g.clave, x: v.x + g.cx * v.k, y: v.y + g.cy * v.k, ...tamanos[g.clave], lotes: cajasDe(g, v.k) })),
        zona, obstaculos, previos,
      ))
  }, [grupos, tamanos, medida, celu, bajo, tarjetaAbierta, quieto, viaje, elegido, item])

  // La imagen de 4000 px solo cuando hace falta (acercó, o pantalla grande).
  useEffect(() => {
    if (grande || !vista) return
    if (vista.k * 1000 * Math.min(window.devicePixelRatio || 1, celu ? 1.5 : 2) > 1750) setGrande(true)
  }, [vista, grande, celu])

  // ── Elegir ─────────────────────────────────────────────────────────────
  const irA = useCallback((it: ItemPlano) => {
    if (!it.centro || !medida) return
    volar(it.recorrido ? vistaDelViaje(it, medida) : vistaDe(it, medida))
  }, [medida, vistaDe, vistaDelViaje, volar])

  // Con teclado, la tarjeta recién existe al llegar: ahí recibe el foco.
  const pideFoco = useRef<number | null>(null)
  useEffect(() => {
    if (!viaje?.llego || pideFoco.current !== viaje.id) return
    pideFoco.current = null
    tarjeta.current?.focus({ preventScroll: true })
  }, [viaje])

  const elegir = useCallback((it: ItemPlano, desdeTira = false, conFicha = false) => {
    clearTimeout(abrir.current)
    elegidoRef.current = it.id
    setElegido(it.id)
    pideFoco.current = null
    // El mismo lote otra vez: el camino ya está dibujado y no vuelve a avisar que llegó.
    setViaje((v) => (it.recorrido ? { id: it.id, llego: v?.id === it.id && v.llego, ficha: conFicha } : null))
    irA(it)
    trackEvent('plano_vivo_lote', { barrio: plano.slug, property_id: it.id })
    if (desdeTira) return
    haptico()
    centrarTira(it.id, true)
  }, [irA, centrarTira, plano.slug])

  const tocarGrupo = useCallback((g: Grupo, conTeclado = false) => {
    if (movido.current || !medida) return
    if (g.items.length === 1) {
      const conFicha = celu && !!g.items[0].dibujo
      elegir(g.items[0], false, conFicha)
      // Deja ver el viaje hasta el lote y recién ahí sube la ficha.
      if (conFicha && !g.items[0].recorrido) setTimeout(() => { if (elegidoRef.current === g.items[0].id) setFicha(g.items[0].id) }, 520)
      if (conTeclado) {
        pideFoco.current = g.items[0].id
        setTimeout(() => tarjeta.current?.focus({ preventScroll: true }), 60)
      }
      return
    }
    haptico()
    clearTimeout(abrir.current)
    setViaje(null)
    elegidoRef.current = null
    setElegido(null)
    setEncima(null)
    if (conTeclado) foco.current = { id: g.items[0].id, desde: quieto }
    // Acerca justo lo necesario para que los pegados se separen.
    let min = Infinity
    for (let i = 0; i < g.items.length; i++)
      for (let j = i + 1; j < g.items.length; j++) {
        const [a, b] = [g.items[i].centro!, g.items[j].centro!]
        min = Math.min(min, Math.hypot(a[0] - b[0], a[1] - b[1]))
      }
    const k = limitar(Math.max(46 / Math.max(min, 0.1), (vistaRef.current?.k ?? 1) * 1.6), 0, K_MAX)
    volar({ k, x: medida.w / 2 - g.cx * k, y: medida.h / 2 - g.cy * k })
  }, [medida, elegir, volar, quieto, celu])

  const alLlegar = useCallback(() => {
    setViaje((v) => (v ? { ...v, llego: true } : v))
    haptico()
  }, [])
  // Celu: se alcanza a leer el tiempo y sube la ficha. Si mueve el plano, no se la impone.
  useEffect(() => {
    if (!viaje?.llego || !viaje.ficha || viaje.suelto) return
    abrir.current = setTimeout(() => {
      if (elegidoRef.current === viaje.id && !movido.current) setFicha(viaje.id)
    }, 1500)
    return () => clearTimeout(abrir.current)
  }, [viaje])

  const soltarViaje = useCallback(() => setViaje((v) => (v && !v.suelto ? { ...v, suelto: true } : v)), [])

  const verTodo = useCallback((conTeclado = false) => {
    clearTimeout(abrir.current)
    setViaje(null)
    if (conTeclado && elegidoRef.current != null) foco.current = { id: elegidoRef.current, desde: quieto }
    elegidoRef.current = null
    setElegido(null)
    if (medida) volar(encuadre(medida))
  }, [medida, encuadre, volar, quieto])

  useEffect(() => {
    const f = foco.current
    if (!f || quieto <= f.desde) return
    const cartel = lienzo.current?.querySelector<HTMLElement>(`.pv-cartel[data-ids~="${f.id}"]`)
    if (!cartel) return
    foco.current = null
    cartel.focus({ preventScroll: true })
  }, [desvios, quieto])

  const acercar = useCallback((f: number, px?: number, py?: number, suave = true) => {
    const v = vistaRef.current
    if (!v || !medida) return
    const x = px ?? medida.w / 2, y = py ?? medida.h / 2
    const k = limitar(v.k * f, encuadre(medida).k, K_MAX)
    soltarViaje()
    const n = { k, x: x - ((x - v.x) / v.k) * k, y: y - ((y - v.y) / v.k) * k }
    if (suave) volar(n)
    else setVista(contener(n, medida))
  }, [medida, encuadre, volar, contener, setVista, soltarViaje])

  // ── Gestos ─────────────────────────────────────────────────────────────
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const toque = useRef({ x: 0, y: 0, t: 0 })

  useEffect(() => {
    const el = lienzo.current
    if (!el) return
    let reposo: ReturnType<typeof setTimeout>
    const rueda = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.pv-suelto')) return
      e.preventDefault()
      frenar()
      const r = el.getBoundingClientRect()
      const paso = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      acercar(Math.exp(-limitar(paso, -120, 120) * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX - r.left, e.clientY - r.top, false)
      clearTimeout(reposo)
      reposo = setTimeout(asentar, 160)
    }
    el.addEventListener('wheel', rueda, { passive: false })
    return () => { el.removeEventListener('wheel', rueda); clearTimeout(reposo) }
  }, [acercar, asentar])

  const bajar = (e: React.PointerEvent) => {
    // Ctrl+clic en Mac abre el menú y puede no avisar que se soltó.
    if (e.pointerType === 'mouse' && (e.button !== 0 || e.ctrlKey)) return
    frenar()
    if (dedos.current.size === 0) { movido.current = false; toque.current = { x: e.clientX, y: e.clientY, t: Date.now() } }
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  const mover = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { soltar(e); return }
    const ant = dedos.current.get(e.pointerId)
    const v = vistaRef.current
    const el = lienzo.current
    if (!ant || !v || !medida || !el) return
    const ahora = { x: e.clientX, y: e.clientY }
    if (!movido.current) {
      if (dedos.current.size < 2 && Math.hypot(ahora.x - toque.current.x, ahora.y - toque.current.y) < 6) return
      movido.current = true
      soltarViaje()
      el.setPointerCapture?.(e.pointerId)
    }
    if (dedos.current.size >= 2) {
      const otro = Array.from(dedos.current.entries()).find(([id]) => id !== e.pointerId)![1]
      const r = el.getBoundingClientRect()
      const f = Math.hypot(ahora.x - otro.x, ahora.y - otro.y) / Math.max(1, Math.hypot(ant.x - otro.x, ant.y - otro.y))
      const mx = (ahora.x + otro.x) / 2 - r.left, my = (ahora.y + otro.y) / 2 - r.top
      const k = limitar(v.k * f, encuadre(medida).k, K_MAX)
      setVista(contener({
        k,
        x: mx - ((mx - v.x) / v.k) * k + (ahora.x - ant.x) / 2,
        y: my - ((my - v.y) / v.k) * k + (ahora.y - ant.y) / 2,
      }, medida))
    } else {
      setVista(contener({ k: v.k, x: v.x + ahora.x - ant.x, y: v.y + ahora.y - ant.y }, medida))
    }
    dedos.current.set(e.pointerId, ahora)
  }
  const soltar = (e: React.PointerEvent) => {
    if (!dedos.current.delete(e.pointerId)) return
    if (dedos.current.size === 0) {
      asentar()
      // El click llega después del pointerup: se libera en el próximo turno.
      setTimeout(() => { movido.current = false }, 0)
    }
  }

  // Celu: la tarjeta que queda en el medio manda al plano.
  const reposoTira = useRef<ReturnType<typeof setTimeout>>()
  const alDeslizarTira = () => {
    clearTimeout(reposoTira.current)
    reposoTira.current = setTimeout(() => {
      if (Date.now() - tiraMandada.current < 900) return
      const el = tira.current
      if (!el) return
      const medio = el.scrollLeft + el.clientWidth / 2
      let mejor: HTMLElement | null = null, d = Infinity
      el.querySelectorAll<HTMLElement>('[data-id]').forEach((t) => {
        const x = Math.abs(t.offsetLeft + t.clientWidth / 2 - medio)
        if (x < d) { d = x; mejor = t }
      })
      const id = Number((mejor as HTMLElement | null)?.dataset.id)
      const it = items.find((i) => i.id === id)
      if (it && it.id !== elegido) elegir(it, true)
    }, 130)
  }
  useEffect(() => () => clearTimeout(reposoTira.current), [])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (ficha != null) setFicha(null); else verTodo(true) } }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [verTodo, ficha])

  const tapado = (g: Grupo) => !!viaje && viaje.id === elegido && !viaje.suelto && !enGrupo(g)
  const conCamino = viaje && viaje.id === elegido ? item : null
  const enFicha = celu ? items.find((i) => i.id === ficha && i.dibujo) : undefined

  // ── Dibujo ─────────────────────────────────────────────────────────────
  const minimo = items.find((i) => i.monto != null)
  const enLista = `/propiedades?q=${encodeURIComponent(plano.nombre)}&${VISTA_LISTA}`
  const soloLotes = items.length > 0 && items.every((i) => i.esLote)
  const listo = !!vista && !!medida
  const acercado = listo && vista.k > encuadre(medida).k * 1.05
  const enGrupo = (g: Grupo) => g.items.some((i) => i.id === elegido)

  return (
    <div
      className="flex h-[calc(100dvh-61px)] flex-col overflow-hidden bg-white lg:h-[calc(100dvh-var(--header-height))]"
      style={{ overscrollBehavior: 'none' }}
    >
      <header className="flex flex-shrink-0 items-center justify-between gap-3 px-4 py-2.5 md:px-6 md:py-3.5">
        <div className="min-w-0">
          <h1 className={`truncate font-bold leading-tight text-gray-900 md:text-[26px] ${plano.nombre.length > 13 ? 'text-[16px]' : 'text-[19px]'}`} style={{ fontFamily: RALEWAY, letterSpacing: '-0.015em' }}>
            {soloLotes ? 'Lotes disponibles' : 'Disponibles'} en <span className="text-[#17613C]">{plano.nombre}</span>
          </h1>
          <p className="mt-0.5 text-[13px] text-gray-600 md:text-[15px]" style={{ fontFamily: POPPINS }}>
            {items.length ? `${items.length} ${items.length === 1 ? 'propiedad' : 'propiedades'}` : 'Hoy no hay nada publicado'}
            {minimo && <> · Desde {minimo.precio.replace(' c/u', '')}</>}
          </p>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          <Link
            href={enLista}
            className="hidden min-h-[44px] items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-gray-700 transition-colors hover:bg-gray-100 md:inline-flex"
            style={{ fontFamily: RALEWAY }}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden /> Ver en lista
          </Link>
          <CompartirPagina titulo={`Disponibles en ${plano.nombre}`} ruta={`/barrios-privados/${plano.slug}/disponibles`} contexto="busqueda" className="max-md:w-[44px] max-md:px-0 max-md:[&>span]:sr-only" />
        </div>
      </header>

      <div
        ref={lienzo}
        className="relative min-h-0 flex-1 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing"
        style={{ background: '#fff' }}
        onPointerDown={bajar}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement).closest('button,a')) return
          const r = e.currentTarget.getBoundingClientRect()
          acercar(1.9, e.clientX - r.left, e.clientY - r.top)
        }}
      >
        {/* Plano */}
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={listo
            ? { width: 1000, height: alto, transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.k})` }
            : { inset: 10 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={plano.imagenChica} alt={`Plano de ${plano.nombre}`} draggable={false} fetchPriority="high" className="absolute inset-0 h-full w-full object-contain" />
          {grande && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={plano.imagen} alt="" draggable={false} onLoad={() => setGrandeLista(true)} className="absolute inset-0 h-full w-full transition-opacity duration-300" style={{ opacity: grandeLista ? 1 : 0 }} />
          )}
        </div>

        {listo && (
          <>
            {/* Lotes pintados */}
            <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width={1000 * vista.k} height={alto * vista.k} viewBox={`0 0 1000 ${alto}`} style={{ transform: `translate(${vista.x}px, ${vista.y}px)` }} aria-hidden>
              <Contornos items={ubicados} elegido={elegido} grosor={2 / vista.k} />
              {conCamino?.recorrido && (
                <LineaRecorrido key={conCamino.id} recorrido={conCamino.recorrido} k={vista.k} espera={560} alLlegar={alLlegar} />
              )}
            </svg>

            {/* Zona tocable: el lote entero cuando está cerca, 40 px cuando está lejos */}
            {grupos.map((g, i) => {
              const t = tamanos[g.clave]
              const d = desvios[g.clave]
              if (!d) return null
              const largo = Math.hypot(d.dx, d.dy)
              const px = vista.x + g.cx * vista.k, py = vista.y + g.cy * vista.k
              // Con el lote fuera de la pantalla, su cartel cortado en el borde no dice nada.
              const aLaVista = px > 0 && px < medida.w && py > 0 && py < medida.h
              const activo = enGrupo(g) || encima === g.clave
              // El punto solo mientras el lote se ve diminuto (celu, todo el barrio).
              const cerca = vista.k > 0.62
              return (
                <div key={g.clave} className="pv-grupo absolute left-0 top-0" style={{ transform: `translate(${px}px, ${py}px)`, visibility: aLaVista ? 'visible' : 'hidden', opacity: tapado(g) ? 0 : 1, zIndex: activo ? 30 : 10, animationDelay: `${Math.min(i * 45, 500)}ms` }}>
                  <span aria-hidden className="pv-mueve pointer-events-none absolute left-0 top-0 h-[2px] origin-left" style={{ width: largo, transform: `translateY(-1px) rotate(${Math.atan2(d.dy, d.dx)}rad)`, background: VERDE, transformOrigin: '0 1px' }} />
                  {!cerca && g.items.map((it) => (
                    <span key={it.id} aria-hidden className="pv-punto pointer-events-none absolute" style={{ left: (it.centro![0] - g.cx) * vista.k, top: (it.centro![1] - g.cy) * vista.k, background: NARANJA }} />
                  ))}
                  <button type="button" tabIndex={-1} aria-hidden onClick={() => tocarGrupo(g)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setEncima(g.clave) }} onPointerLeave={() => setEncima(null)} className="absolute -left-5 -top-5 h-10 w-10 cursor-pointer rounded-full" />
                  <button
                    type="button"
                    tabIndex={tapado(g) ? -1 : undefined}
                    data-ids={g.items.map((i) => i.id).join(' ')}
                    onClick={(e) => tocarGrupo(g, e.detail === 0)}
                    onPointerEnter={(e) => { if (e.pointerType === 'mouse') setEncima(g.clave) }}
                    onPointerLeave={() => setEncima(null)}
                    aria-label={[g.nombre, g.superficie, g.precio].filter(Boolean).join(', ')}
                    aria-pressed={g.items.length === 1 ? enGrupo(g) : undefined}
                    className="pv-mueve pv-cartel absolute left-0 top-0 flex cursor-pointer flex-col justify-center text-left"
                    style={{
                      width: t.w, height: t.h, padding: compacto ? '0 8px' : '0 12px', fontFamily: POPPINS,
                      transform: `translate(${d.dx - t.w / 2}px, ${d.dy - t.h / 2}px)`,
                      pointerEvents: tapado(g) ? 'none' : undefined,
                      background: activo ? VERDE : '#fff', borderColor: VERDE, color: activo ? '#fff' : '#111',
                    }}
                  >
                    <span className={`block whitespace-nowrap font-bold leading-[1.2] ${compacto ? 'text-[11.5px]' : 'text-[15px]'}`} style={{ color: activo ? '#fff' : VERDE }}>{g.nombre}</span>
                    {!compacto && g.superficie && <span className="block whitespace-nowrap text-[13px] leading-[1.35]" style={{ color: activo ? 'rgba(255,255,255,.85)' : '#4b5563' }}>{g.superficie}</span>}
                    <span className={`block whitespace-nowrap font-semibold leading-[1.3] tabular-nums ${compacto ? 'text-[11.5px]' : 'text-[15px]'}`}>{g.precio}</span>
                  </button>
                </div>
              )
            })}
          </>
        )}

        {/* Tiempos: aparecen al llegar */}
        {conCamino?.recorrido && viaje?.llego && <Tiempos recorrido={conCamino.recorrido} />}

        {/* Zoom */}
        <div className={`absolute bottom-3 right-3 z-40 flex gap-2 ${bajo ? 'flex-row' : 'flex-col md:bottom-5 md:right-5'}`} onPointerDown={(e) => e.stopPropagation()}>
          {acercado && (
            <button type="button" onClick={() => verTodo()} aria-label="Ver todo el barrio" title="Ver todo el barrio" className="pv-control"><Scan className="h-5 w-5" aria-hidden /></button>
          )}
          <button type="button" onClick={() => acercar(1.7)} aria-label="Acercar" className="pv-control pv-solo-compu"><Plus className="h-5 w-5" aria-hidden /></button>
          <button type="button" onClick={() => acercar(1 / 1.7)} aria-label="Alejar" className="pv-control pv-solo-compu"><Minus className="h-5 w-5" aria-hidden /></button>
        </div>

        <Link
          href={enLista}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-3 z-40 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-4 text-[14px] font-semibold text-gray-900 shadow-[0_2px_10px_rgba(0,0,0,.2)] md:hidden"
          style={{ fontFamily: RALEWAY }}
        >
          <LayoutGrid className="h-4 w-4" aria-hidden /> Ver en lista
        </Link>

        {/* Compu: lo que no dice en qué lote está */}
        {sinUbicar.length > 0 && !celu && listo && (
          <div className="pv-suelto absolute bottom-5 left-5 z-20 rounded-2xl bg-white px-4 py-3 shadow-[0_4px_20px_rgba(0,0,0,.14)]" onPointerDown={(e) => e.stopPropagation()} style={{ fontFamily: POPPINS }}>
            <p className="text-[12px] text-gray-500">También en {plano.nombre}</p>
            {sinUbicar.map((i) => (
              <Link key={i.id} href={i.href} onClick={() => recordar(i.id)} className="mt-1 flex items-center gap-2 text-[14px] text-gray-900 hover:underline">
                <span>{i.nombre}{i.superficie ? ` · ${i.superficie}` : ''}</span>
                <span className="font-semibold">{i.precio}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#17613C]" aria-hidden />
              </Link>
            ))}
          </div>
        )}

        {items.length === 0 && (
          <div className="pv-suelto absolute inset-x-4 top-1/2 z-40 mx-auto max-w-[360px] -translate-y-1/2 rounded-2xl bg-white p-6 text-center shadow-[0_12px_48px_rgba(0,0,0,.22)]" onPointerDown={(e) => e.stopPropagation()} style={{ cursor: 'default' }}>
            <p className="text-[17px] font-semibold text-gray-900" style={{ fontFamily: RALEWAY }}>Hoy no tenemos nada publicado en {plano.nombre}</p>
            <Link href={`/barrios-privados/${plano.slug}`} className="mt-4 flex min-h-[48px] items-center justify-center rounded-full bg-[#17613C] text-[15px] font-semibold text-white" style={{ fontFamily: RALEWAY }}>Conocer el barrio</Link>
          </div>
        )}

        {/* Compu: tarjeta del elegido */}
        {item && !celu && !enViaje && (
          <aside
            key={item.id}
            ref={tarjeta}
            tabIndex={-1}
            aria-label={[item.nombre, item.superficie, item.precio].filter(Boolean).join(', ')}
            className={`pv-tarjeta pv-suelto absolute right-5 top-2 z-50 overflow-y-auto rounded-2xl bg-white shadow-[0_12px_48px_rgba(0,0,0,.22)] outline-none ${bajo ? 'flex' : ''}`}
            style={{ width: ANCHO_TARJETA, maxHeight: 'calc(100% - 16px)', cursor: 'default', touchAction: 'pan-y' }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {item.dibujo && !bajo ? (
              <div className="pt-12"><LoteConMedidas dibujo={item.dibujo} ancho={ANCHO_TARJETA} alto={Math.min(370, medida!.h - 270)} /></div>
            ) : (
              <div className={`relative bg-gray-100 ${bajo ? 'w-[112px] flex-shrink-0' : 'aspect-[4/3]'}`}>
                {item.foto && <Image src={item.foto} alt={item.titulo} fill sizes="340px" className="object-cover" />}
              </div>
            )}
            <div className={bajo ? 'min-w-0 flex-1 p-3.5' : 'p-5'}>
              <Datos item={item} chico={bajo} />
              {item.dibujo && !bajo && <Detalle item={item} />}
              <Link href={item.href} onClick={() => recordar(item.id)} className={`flex items-center justify-center gap-2 rounded-full bg-[#17613C] text-[15px] font-semibold text-white transition-colors hover:bg-[#0F4A2C] ${bajo ? 'mt-2.5 min-h-[44px]' : 'mt-4 min-h-[48px]'}`} style={{ fontFamily: RALEWAY }}>
                Ver {item.esLote ? 'el lote' : 'la propiedad'} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            <button type="button" onClick={(e) => verTodo(e.detail === 0)} aria-label="Cerrar" className={`absolute flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-900 ${bajo ? 'right-1.5 top-1.5' : 'right-3 top-3 shadow-md'}`}><X className="h-5 w-5" aria-hidden /></button>
          </aside>
        )}
      </div>

      {/* Celu: tarjetas */}
      <div
        ref={tira}
        onScroll={alDeslizarTira}
        className="flex flex-shrink-0 snap-x snap-mandatory gap-3 overflow-x-auto px-[9vw] pt-3 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)', position: 'relative' }}
      >
        {items.map((i) => (
          <div key={i.id} data-id={i.id} className="relative w-[82vw] flex-shrink-0 snap-center rounded-2xl bg-white shadow-[0_2px_14px_rgba(0,0,0,.13)]">
            <Link href={i.href} onClick={() => recordar(i.id)} className="flex items-center gap-3 p-2.5">
              <span className="relative h-[84px] w-[96px] flex-shrink-0 overflow-hidden rounded-xl bg-gray-100">
                {i.foto && <Image src={i.foto} alt="" fill sizes="96px" className="object-cover" />}
              </span>
              <span className="min-w-0 flex-1"><Datos item={i} chico sinUbicar={!i.centro} /></span>
              {!i.dibujo && <ArrowRight className="mr-1 h-5 w-5 flex-shrink-0 text-[#17613C]" aria-hidden />}
            </Link>
            {i.dibujo && (
              <button type="button" onClick={() => { elegir(i); setViaje(null); setFicha(i.id) }} className="absolute right-2 top-1/2 flex h-[64px] w-[64px] -translate-y-1/2 flex-col items-center justify-center gap-1 rounded-xl bg-[#17613C] text-[12px] font-semibold text-white" style={{ fontFamily: RALEWAY }}>
                <Ruler className="h-5 w-5" aria-hidden /> Medidas
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Celu: el lote con sus medidas */}
      {enFicha?.dibujo && medida && (
        <FichaMedidas item={enFicha} ancho={medida.w} cerrar={() => setFicha(null)} alIrse={() => recordar(enFicha.id)} />
      )}

      <style dangerouslySetInnerHTML={{ __html: ESTILOS }} />
    </div>
  )
}

function Datos({ item, chico = false, sinUbicar = false }: { item: ItemPlano; chico?: boolean; sinUbicar?: boolean }) {
  return (
    <span className="block" style={{ fontFamily: POPPINS }}>
      <span className={`block truncate font-semibold text-[#17613C] ${chico ? 'text-[14px]' : 'text-[16px]'}`}>{item.nombre}</span>
      <span className={`block font-bold tabular-nums text-gray-900 ${chico ? 'text-[19px] leading-snug' : 'text-[25px] leading-tight'}`}>{item.precio}</span>
      <span className={`block truncate text-gray-600 ${chico ? 'text-[13px]' : 'mt-1 text-[15px]'}`}>
        {[item.superficie, item.dibujo?.fondo && !chico ? `${metros(item.dibujo.frente)} × ${metros(item.dibujo.fondo)} m` : null, sinUbicar ? 'Consultá la ubicación' : null].filter(Boolean).join(' · ')}
      </span>
    </span>
  )
}

const enPalabras = (r: Recorrido) =>
  `A ${r.enAuto} min en auto del ingreso${r.aLaLaguna ? ` y a ${r.aLaLaguna} min caminando de la laguna` : ''}.`

function Tiempos({ recorrido: r }: { recorrido: Recorrido }) {
  return (
    <div role="status" className="pv-tiempos pointer-events-none absolute left-3 right-3 top-3 z-40 mx-auto flex w-fit max-w-full items-stretch rounded-2xl bg-white shadow-[0_6px_28px_rgba(0,0,0,.2)] md:left-5 md:right-auto md:top-5 md:mx-0" style={{ fontFamily: POPPINS }}>
      <span className="flex items-center gap-2.5 px-4 py-2.5">
        <Car className="h-6 w-6 flex-shrink-0 text-[#1A6DF0]" aria-hidden />
        <span><b className="block text-[20px] leading-tight text-gray-900">{r.enAuto} min</b><span className="block whitespace-nowrap text-[13px] leading-tight text-gray-600">desde el ingreso</span></span>
      </span>
      {r.aLaLaguna && (
        <span className="flex items-center gap-2.5 py-2.5 pl-1 pr-4">
          <Footprints className="h-6 w-6 flex-shrink-0 text-[#17613C]" aria-hidden />
          <span><b className="block text-[20px] leading-tight text-gray-900">{r.aLaLaguna} min</b><span className="block whitespace-nowrap text-[13px] leading-tight text-gray-600">a pie a la laguna</span></span>
        </span>
      )}
    </div>
  )
}

/** Lo que el dibujo no dice solo: hacia dónde mira y cuánto hay que dejar libre. */
function Detalle({ item }: { item: ItemPlano }) {
  const d = item.dibujo!
  return (
    <p className="mt-2 text-[14px] leading-relaxed text-gray-700" style={{ fontFamily: POPPINS }}>
      {d.esquina ? 'En esquina, frente' : 'Frente'} al {d.rumbo}.
      {d.retiros && <> Se dejan libres {d.retiros.frente} m adelante y {d.retiros.resto} m en los costados y el fondo.</>}
    </p>
  )
}

function FichaMedidas({ item, ancho, cerrar, alIrse }: { item: ItemPlano; ancho: number; cerrar: () => void; alIrse: () => void }) {
  const caja = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    caja.current?.focus({ preventScroll: true })
    return () => antes?.focus?.({ preventScroll: true })
  }, [])
  const alto = limitar(window.innerHeight - 330, 230, 420)
  return (
    <div className="pv-velo fixed inset-0 z-[60] flex items-end bg-black/45 md:hidden" onClick={cerrar}>
      <div ref={caja} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Medidas: ${item.nombre}`} onClick={(e) => e.stopPropagation()} className="pv-hoja relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-white px-5 pt-5 outline-none" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 18px)' }}>
        <div className="pr-12"><Datos item={item} /></div>
        <button type="button" onClick={cerrar} aria-label="Cerrar" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-gray-100 text-gray-900"><X className="h-5 w-5" aria-hidden /></button>
        <div className="mt-2"><LoteConMedidas dibujo={item.dibujo!} ancho={ancho - 40} alto={alto} /></div>
        <Detalle item={item} />
        {item.recorrido && <p className="mt-1 text-[14px] leading-relaxed text-gray-700" style={{ fontFamily: POPPINS }}>{enPalabras(item.recorrido)}</p>}
        <Link href={item.href} onClick={alIrse} className="mt-4 flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-[#17613C] text-[16px] font-semibold text-white" style={{ fontFamily: RALEWAY }}>
          Ver el lote <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  )
}

const Contornos = memo(function Contornos({ items, elegido, grosor }: { items: ItemPlano[]; elegido: number | null; grosor: number }) {
  return (
    <>
      {items.flatMap((i) => i.contornos.map((c, n) => (
        <polygon key={`${i.id}-${n}`} className="pv-lote" points={c.map((p) => p.join(',')).join(' ')} fill={NARANJA} fillOpacity={elegido === i.id ? 1 : 0.86} stroke="#fff" strokeWidth={elegido === i.id ? grosor * 1.8 : grosor} strokeLinejoin="round" />
      )))}
    </>
  )
})

const ESTILOS = `
.pv-cartel { border-width: 2px; border-style: solid; border-radius: 10px; box-shadow: 0 3px 12px rgba(0,0,0,.16); }
.pv-cartel:focus-visible { outline: 3px solid ${NARANJA}; outline-offset: 2px; }
.pv-mueve { transition: transform .28s cubic-bezier(.22,1,.36,1), width .28s cubic-bezier(.22,1,.36,1), background-color .15s, color .15s; }
.pv-tiempos { animation: pv-baja .4s cubic-bezier(.22,1,.36,1) both; }
@keyframes pv-baja { from { opacity: 0; transform: translateY(-14px) } to { opacity: 1; transform: none } }
.pv-grupo { transition: opacity .3s; animation: pv-aparece .35s ease-out backwards; }
.pv-punto { width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%; border: 2.5px solid #fff; box-shadow: 0 0 0 5px rgba(240,86,10,.28), 0 1px 4px rgba(0,0,0,.3); }
.pv-lote { filter: drop-shadow(0 0 1px rgba(150,45,0,.55)); transition: fill-opacity .2s; }
.pv-control { display: flex; width: 44px; height: 44px; align-items: center; justify-content: center; border-radius: 999px; background: #fff; color: #111; box-shadow: 0 2px 10px rgba(0,0,0,.2); transition: transform .15s; }
.pv-control:active { transform: scale(.94); }
.pv-tarjeta { animation: pv-entra .32s cubic-bezier(.22,1,.36,1) both; }
@media (max-width: 767px) { .pv-solo-compu { display: none; } .pv-cartel { border-width: 1.5px; border-radius: 8px; } .pv-punto { width: 13px; height: 13px; margin: -6.5px 0 0 -6.5px; border-width: 2px; box-shadow: 0 0 0 4px rgba(240,86,10,.28); } }
.pv-velo { animation: pv-aparece .22s ease-out both; }
.pv-hoja { animation: pv-sube .34s cubic-bezier(.22,1,.36,1) both; }
@keyframes pv-sube { from { transform: translateY(100%) } to { transform: none } }
@keyframes pv-aparece { from { opacity: 0 } to { opacity: 1 } }
@keyframes pv-entra { from { opacity: 0; transform: translateX(24px) } to { opacity: 1; transform: none } }
@media (prefers-reduced-motion: reduce) { .pv-mueve, .pv-control, .pv-grupo { transition: none } .pv-grupo, .pv-tiempos, .pv-tarjeta, .pv-velo, .pv-hoja { animation: none } }
`
