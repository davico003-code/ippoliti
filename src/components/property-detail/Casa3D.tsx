'use client'

import { useEffect, useRef, useState } from 'react'
import { trackEvent } from '@/lib/analytics'
import { CASAS_UNA_PLANTA } from '@/lib/casas-3d'
import s from './Casa3D.module.css'

/* eslint-disable @typescript-eslint/no-explicit-any */

// Modelo 3D de la casa para girar con el dedo (6-dic-2026). Misma receta que
// las unidades de Galinda!: paredes = cajas levantadas del plano de obra a
// escala, piso = vista cenital amoblada calzada sobre el plano, muebles con
// relieve. three.js (r128, cdnjs, ya permitido en la CSP) y los archivos del
// modelo se bajan recién cuando la sección está por entrar en pantalla.
const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'

type Piso = 'pb' | 'pa'
type Modelo = {
  w: number
  h: number
  mpp: number
  nom: Record<Piso, [string, number, number][]>
  p: Record<Piso, { rects: number[][]; bb: number[]; alt?: boolean }>
}

let cargaThree: Promise<any> | null = null
function traeThree(): Promise<any> {
  const w = window as any
  if (w.THREE) return Promise.resolve(w.THREE)
  if (!cargaThree) {
    cargaThree = new Promise((ok, mal) => {
      const sc = document.createElement('script')
      sc.src = THREE_URL
      sc.async = true
      sc.onload = () => {
        if (w.THREE) return ok(w.THREE)
        cargaThree = null
        mal(new Error('three'))
      }
      sc.onerror = () => {
        cargaThree = null
        mal(new Error('three'))
      }
      document.head.appendChild(sc)
    })
  }
  return cargaThree
}

export default function Casa3D({ clave }: { clave: string }) {
  const unaPlanta = CASAS_UNA_PLANTA.has(clave)
  const escRef = useRef<HTMLDivElement>(null)
  const cvRef = useRef<HTMLCanvasElement>(null)
  const rotRef = useRef<HTMLDivElement>(null)
  const motor = useRef<{ piso: (p: Piso) => void; zoom: (f: number) => void; arriba: (on: boolean) => void; plano: (on: boolean) => void } | null>(null)
  const [piso, setPiso] = useState<Piso>('pb')
  const [arriba, setArriba] = useState(false)
  const [plano, setPlano] = useState(false)
  const [listo, setListo] = useState(false)
  const [tocado, setTocado] = useState(false)
  const [error, setError] = useState(false)
  const base = `/casas-3d/${clave}/`
  // Lo elegido antes de que termine de cargar el modelo (planta, plano) vale igual.
  const elegido = useRef({ piso: 'pb' as Piso, plano: false, arriba: false })

  useEffect(() => {
    const esc = escRef.current
    const cv = cvRef.current
    const rot = rotRef.current
    if (!esc || !cv || !rot) return
    let vivo = true
    let fin: () => void = () => {}

    const arranca = (THREE: any, M: Modelo) => {
      let R: any
      try {
        R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true })
      } catch {
        setError(true)
        return
      }
      let pisoAct: Piso = elegido.current.piso
      let modoPlano = elegido.current.plano
      let grupo: any = null
      let suelo: any = null
      let geo: any = null
      let SX = 512
      let SY = 256
      let az = elegido.current.arriba ? 0 : -0.7
      let pol = elegido.current.arriba ? 0.02 : 0.92
      let dist = 30
      let tAz = az
      let tPol = pol
      let tDist = 30
      let dBase = 30
      let sucio = true
      let auto = true
      let visible = true
      let ancho = 0
      let alto = 0
      let eraAngosta: boolean | null = null
      let cuadroId = 0
      const obj = new THREE.Vector3()
      const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const tex: Record<string, any> = {}
      const alturas: Partial<Record<Piso, Uint8ClampedArray>> = {}
      const cargador = new THREE.TextureLoader()
      const tocar = () => {
        auto = false
        setTocado(true)
      }
      // El piso no se muestra hasta que bajó SU textura (si no, three lo pinta negro).
      const muestraSuelo = (n: string) => {
        if (suelo && suelo.userData.tex === n) {
          suelo.visible = true
          R.shadowMap.needsUpdate = true
          sucio = true
        }
      }
      const textura = (n: string) => {
        if (!tex[n]) {
          tex[n] = cargador.load(
            base + n,
            () => {
              if (!vivo) return
              setListo(true)
              muestraSuelo(n)
            },
            undefined,
            () => {
              if (vivo && !Object.values(tex).some((t) => t.image?.width)) setError(true)
            },
          )
          tex[n].encoding = THREE.sRGBEncoding
          tex[n].anisotropy = R.capabilities.getMaxAnisotropy()
        }
        return tex[n]
      }

      R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      R.outputEncoding = THREE.sRGBEncoding
      R.shadowMap.enabled = true
      R.shadowMap.type = THREE.PCFSoftShadowMap
      // La escena no se mueve (gira la cámara): la sombra se recalcula solo al rearmar.
      R.shadowMap.autoUpdate = false
      const escena = new THREE.Scene()
      const cam = new THREE.PerspectiveCamera(30, 1.6, 0.5, 400)
      escena.add(new THREE.HemisphereLight(0xffffff, 0xb9c4c0, 0.72))
      const sol = new THREE.DirectionalLight(0xfff4e6, 0.5)
      sol.position.set(14, 30, 10)
      sol.castShadow = true
      sol.shadow.mapSize.set(2048, 2048)
      const sc = sol.shadow.camera
      sc.left = -26
      sc.right = 26
      sc.top = 26
      sc.bottom = -26
      sc.near = 1
      sc.far = 90
      sol.shadow.bias = -0.0006
      escena.add(sol)
      const sombra = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.14 }))
      sombra.rotation.x = -Math.PI / 2
      sombra.position.y = -0.62
      sombra.receiveShadow = true
      escena.add(sombra)

      // En pantalla vertical la cámara se aleja para que entre el ancho.
      const ajusta = () => {
        const a = ancho / Math.max(alto, 1)
        return a < 1.2 ? Math.min(1.2 / a, 1.9) : 1
      }

      let chips: { e: HTMLSpanElement; t: number; v: any }[] = []
      const rotula = () => {
        rot.textContent = ''
        chips = M.nom[pisoAct].map((n) => {
          const e = document.createElement('span')
          e.className = s.rot
          e.textContent = n[0]
          rot.appendChild(e)
          return { e, t: n[0].length, v: new THREE.Vector3((n[1] - M.w / 2) * M.mpp, 1.3, (n[2] - M.h / 2) * M.mpp) }
        })
      }
      const vv = new THREE.Vector3()
      const ubicaRotulos = (w: number, h: number) => {
        const puestos: number[][] = []
        chips.forEach((c) => {
          if (modoPlano) {
            c.e.style.display = 'none'
            return
          }
          vv.copy(c.v).project(cam)
          const x = (vv.x * 0.5 + 0.5) * w
          const y = (-vv.y * 0.5 + 0.5) * h
          const mw = c.t * 3.7 + 12
          if (vv.z > 1 || x < mw || x > w - mw || y < 14 || y > h - 14) {
            c.e.style.display = 'none'
            return
          }
          for (const p of puestos) {
            if (Math.abs(p[0] - x) < p[2] + mw && Math.abs(p[1] - y) < 26) {
              c.e.style.display = 'none'
              return
            }
          }
          puestos.push([x, y, mw])
          c.e.style.display = ''
          c.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`
        })
      }

      const relieve = () => {
        if (!M.p[pisoAct].alt || modoPlano) return
        const p = pisoAct
        const g = geo
        const su = suelo
        const nx = SX + 1
        const ny = SY + 1
        const pone = (px: Uint8ClampedArray) => {
          if (p !== pisoAct || g !== geo) return
          const pos = g.attributes.position
          for (let i = 0; i < pos.count; i++) pos.setZ(i, (px[i * 4] / 255) * 1.55)
          pos.needsUpdate = true
          g.computeVertexNormals()
          su.castShadow = true
          R.shadowMap.needsUpdate = true
          sucio = true
        }
        const ya = alturas[p]
        if (ya) return pone(ya)
        const im = new Image()
        im.onload = () => {
          if (!vivo) return
          try {
            const c = document.createElement('canvas')
            c.width = nx
            c.height = ny
            const x = c.getContext('2d')
            if (!x) return
            x.drawImage(im, 0, 0, nx, ny)
            const d = x.getImageData(0, 0, nx, ny).data
            alturas[p] = d
            pone(d)
          } catch {
            /* sin relieve: el piso queda plano */
          }
        }
        im.src = `${base}alt-${p}.png`
      }

      const arma = () => {
        if (grupo) {
          escena.remove(grupo)
          grupo.traverse((o: any) => {
            o.geometry?.dispose()
            if (o.material && o !== suelo) o.material.dispose?.()
          })
          suelo?.material.dispose()
        }
        grupo = new THREE.Group()
        const d = M.p[pisoAct]
        const k = M.mpp
        const W = M.w * k
        const H = M.h * k
        const cx = M.w / 2
        const cy = M.h / 2
        const ALTO = 1.2
        const recorte = pisoAct === 'pa' && !modoPlano
        SX = 512
        SY = Math.round((512 * M.h) / M.w)
        geo = new THREE.PlaneGeometry(W, H, SX, SY)
        suelo = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({
            map: textura(`${modoPlano ? 'plano' : 'top'}-${pisoAct}.webp`),
            transparent: recorte,
            alphaTest: recorte ? 0.5 : 0,
            roughness: 0.94,
            metalness: 0,
          }),
        )
        const nTex = `${modoPlano ? 'plano' : 'top'}-${pisoAct}.webp`
        suelo.userData.tex = nTex
        suelo.visible = !!tex[nTex]?.image?.width
        if (suelo.visible) setListo(true)
        suelo.rotation.x = -Math.PI / 2
        suelo.receiveShadow = true
        grupo.add(suelo)
        if (pisoAct === 'pb' || modoPlano) {
          const b = new THREE.Mesh(
            new THREE.BoxGeometry(W, 0.5, H),
            new THREE.MeshStandardMaterial({ color: modoPlano ? 0xdfe4e1 : 0x6b5846, roughness: 1 }),
          )
          b.position.y = -0.26
          b.castShadow = true
          grupo.add(b)
        }
        const mat = new THREE.MeshStandardMaterial({ color: 0xf1eee7, roughness: 0.9, metalness: 0 })
        d.rects.forEach((q) => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(q[2] * k, ALTO, q[3] * k), mat)
          m.position.set((q[0] + q[2] / 2 - cx) * k, ALTO / 2, (q[1] + q[3] / 2 - cy) * k)
          m.castShadow = true
          m.receiveShadow = true
          grupo.add(m)
        })
        escena.add(grupo)
        relieve()
        const bb = d.bb
        let ox = ((bb[0] + bb[2]) / 2 - cx) * k
        const oz = ((bb[1] + bb[3]) / 2 - cy) * k
        const an = (bb[2] - bb[0]) * k
        const angosta = ancho / Math.max(alto, 1) < 1
        if (pisoAct === 'pb') {
          if (angosta) {
            ox *= 0.8
            dBase = an * 2.0
          } else {
            ox *= 0.2
            dBase = Math.max(W * 1.22, H * 2.6)
          }
        } else {
          dBase = an * (an > 13 ? (angosta ? 1.7 : 2.4) : angosta ? 2.5 : 2.9)
        }
        obj.set(ox, 0, oz * 0.6)
        tDist = dist = dBase
        rotula()
        R.shadowMap.needsUpdate = true
        sucio = true
      }

      const tam = () => {
        const r = esc.getBoundingClientRect()
        ancho = r.width
        alto = r.height
        if (!ancho || !alto) return
        R.setSize(ancho, alto, false)
        cam.aspect = ancho / alto
        cam.updateProjectionMatrix()
        sucio = true
        const an = ancho / alto < 1
        if (grupo && an !== eraAngosta) {
          eraAngosta = an
          arma()
        }
        eraAngosta = an
      }
      const ro = new ResizeObserver(tam)
      ro.observe(esc)
      const io = new IntersectionObserver((en) => {
        visible = en[0].isIntersecting
        if (visible) sucio = true
      })
      io.observe(esc)

      const cuadro = () => {
        cuadroId = requestAnimationFrame(cuadro)
        if (!visible || !grupo) return
        if (auto && !quieto) {
          tAz += 0.0016
          sucio = true
        }
        const d1 = tAz - az
        const d2 = tPol - pol
        const d3 = tDist - dist
        if (Math.abs(d1) + Math.abs(d2) + Math.abs(d3) > 0.0005) {
          az += d1 * 0.14
          pol += d2 * 0.14
          dist += d3 * 0.14
          sucio = true
        }
        if (!sucio) return
        sucio = false
        const D = dist * ajusta()
        const si = Math.sin(pol)
        cam.position.set(obj.x + D * si * Math.sin(az), D * Math.cos(pol), obj.z + D * si * Math.cos(az))
        cam.lookAt(obj)
        R.render(escena, cam)
        ubicaRotulos(ancho, alto)
      }

      // Arrastre: horizontal gira; vertical inclina solo con mouse (en el celu
      // el dedo vertical mueve la página, por eso touch-action: pan-y).
      let arr: { x: number; y: number; t: string } | null = null
      let avisado = false
      const baja = (e: PointerEvent) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return
        arr = { x: e.clientX, y: e.clientY, t: e.pointerType }
        tocar()
        if (!avisado) {
          avisado = true
          trackEvent('casa_3d_girar', { casa: clave })
        }
        try {
          cv.setPointerCapture(e.pointerId)
        } catch {
          /* sin captura igual gira */
        }
      }
      const mueve = (e: PointerEvent) => {
        if (!arr) return
        if (arr.t === 'mouse' && !(e.buttons & 1)) {
          arr = null
          return
        }
        const dx = e.clientX - arr.x
        const dy = e.clientY - arr.y
        arr.x = e.clientX
        arr.y = e.clientY
        tAz -= dx * 0.008
        if (arr.t === 'mouse') {
          tPol = Math.max(0.02, Math.min(1.35, tPol - dy * 0.006))
          setArriba(false)
          elegido.current.arriba = false
        }
        sucio = true
      }
      const suelta = () => {
        arr = null
      }
      const zoom = (f: number) => {
        tDist = Math.max(dBase * 0.28, Math.min(dBase * 1.5, tDist * f))
        tocar()
        sucio = true
      }
      const tecla = (e: KeyboardEvent) => {
        if (e.key === 'ArrowLeft') tAz += 0.2
        else if (e.key === 'ArrowRight') tAz -= 0.2
        else if (e.key === '+' || e.key === '=') zoom(0.82)
        else if (e.key === '-') zoom(1.22)
        else return
        auto = false
        e.preventDefault()
        sucio = true
      }
      cv.addEventListener('pointerdown', baja)
      cv.addEventListener('pointermove', mueve)
      cv.addEventListener('pointerup', suelta)
      cv.addEventListener('pointercancel', suelta)
      cv.addEventListener('keydown', tecla)
      const vuelve = () => {
        R.shadowMap.needsUpdate = true
        sucio = true
      }
      cv.addEventListener('webglcontextrestored', vuelve)

      motor.current = {
        piso: (p) => {
          if (p === pisoAct) return
          pisoAct = p
          arma()
        },
        zoom,
        arriba: (on) => {
          tocar()
          if (on) {
            tPol = 0.02
            tAz = Math.round(az / (Math.PI * 2)) * Math.PI * 2
          } else {
            tPol = 0.92
            tAz = az - 0.7
          }
          sucio = true
        },
        plano: (on) => {
          modoPlano = on
          const d = tDist
          arma()
          tDist = dist = d
        },
      }

      tam()
      arma()
      cuadroId = requestAnimationFrame(cuadro)

      fin = () => {
        cancelAnimationFrame(cuadroId)
        ro.disconnect()
        io.disconnect()
        cv.removeEventListener('pointerdown', baja)
        cv.removeEventListener('pointermove', mueve)
        cv.removeEventListener('pointerup', suelta)
        cv.removeEventListener('pointercancel', suelta)
        cv.removeEventListener('keydown', tecla)
        cv.removeEventListener('webglcontextrestored', vuelve)
        rot.textContent = ''
        sombra.geometry.dispose()
        sombra.material.dispose()
        motor.current = null
        Object.values(tex).forEach((t) => t.dispose())
        grupo?.traverse((o: any) => {
          o.geometry?.dispose()
          o.material?.dispose?.()
        })
        R.dispose()
      }
    }

    // Nada se baja hasta que la sección está cerca de la pantalla.
    const espera = new IntersectionObserver(
      (en) => {
        if (!en[0].isIntersecting) return
        espera.disconnect()
        Promise.all([traeThree(), fetch(`${base}mod.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('mod'))))])
          .then(([THREE, M]) => {
            if (vivo) arranca(THREE, M as Modelo)
          })
          .catch(() => {
            if (vivo) setError(true)
          })
      },
      { rootMargin: '500px 0px' },
    )
    espera.observe(esc)

    return () => {
      vivo = false
      espera.disconnect()
      fin()
    }
  }, [base, clave])

  const elige = (p: Piso) => {
    setPiso(p)
    elegido.current.piso = p
    motor.current?.piso(p)
  }

  return (
    <div className={s.caja}>
      {!unaPlanta && (
        <div className={s.pisos} role="group" aria-label="Elegir planta">
          <button type="button" aria-pressed={piso === 'pb'} onClick={() => elige('pb')}>Planta baja</button>
          <button type="button" aria-pressed={piso === 'pa'} onClick={() => elige('pa')}>Planta alta</button>
        </div>
      )}

      <div ref={escRef} className={`${s.esc} ${listo ? s.listo : ''} ${tocado ? s.tocado : ''}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.espera} src={`${base}plano-${piso}.webp`} alt="Plano de la casa" loading="lazy" decoding="async" />
        <canvas ref={cvRef} tabIndex={0} role="img" aria-label="Modelo 3D de la casa. Arrastrá para girarlo; con el teclado, flechas para girar y más o menos para acercar." />
        <div ref={rotRef} aria-hidden="true" />
        {!error && <div className={s.ayuda}>Arrastrá para girar</div>}
        {error && <div className={s.error}>No se pudo cargar el modelo. Probá recargar la página.</div>}
      </div>

      <div className={s.ctl}>
        <div className={s.zoom}>
          <button type="button" aria-label="Alejar" onClick={() => motor.current?.zoom(1.25)}>−</button>
          <button type="button" aria-label="Acercar" onClick={() => motor.current?.zoom(0.8)}>+</button>
        </div>
        <button
          type="button"
          aria-pressed={arriba}
          onClick={() => {
            motor.current?.arriba(!arriba)
            elegido.current.arriba = !arriba
            setArriba(!arriba)
          }}
        >
          Desde arriba
        </button>
        <button
          type="button"
          aria-pressed={plano}
          onClick={() => {
            motor.current?.plano(!plano)
            elegido.current.plano = !plano
            setPlano(!plano)
          }}
        >
          {plano ? 'Ver amoblado' : 'Ver el plano'}
        </button>
      </div>

      <p className={s.nota}>
        Armado sobre el plano de obra, a escala. Los muebles y los autos son ilustrativos.
      </p>
    </div>
  )
}
