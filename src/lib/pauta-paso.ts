// PASOS QUE HILO TIENE QUE VER (David, 12-dic-2026: "si hacen clic en tasación,
// nosotros no nos enteramos").
//
// Hay pasos que no son una consulta pero dicen si un anuncio funciona: en el
// tasador (calculó un valor → abrió el pedido → lo mandó) y en la página de un
// emprendimiento (tocó el WhatsApp). Antes solo los veía Analytics. Ahora la web
// se los avisa a Hilo con el anuncio del que vino la visita.
//
// Best-effort y sin datos de la persona: si falla, la página no se entera.

export type PasoPauta = 'tasador_valor' | 'tasador_formulario' | 'tasador_pedido' | 'emprendimiento_whatsapp' | 'whatsapp_web'

const CAMPOS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const
// Los utm con los que entró a la web (cualquier origen): duran lo que la pestaña.
// Clave APARTE de la de lib/pauta-visita.ts, que además cambia cómo se comporta
// el WhatsApp de la ficha; esta solo sirve para saber de qué anuncio vino el paso.
const CLAVE_ENTRADA = 'si-utm-entrada'
const CLAVE_PAUTA = 'si-pauta-utm'

/** Una vez por carga (layout): si la URL trae utm, quedan para el resto de la visita. */
export function guardarUtmDeEntrada(): void {
  try {
    const barra = new URLSearchParams(window.location.search)
    const utm = new URLSearchParams()
    for (const c of CAMPOS) {
      const v = barra.get(c)
      if (v) utm.set(c, v.slice(0, 200))
    }
    if (utm.toString()) window.sessionStorage.setItem(CLAVE_ENTRADA, utm.toString())
  } catch {
    /* modo privado */
  }
}

/** Los utm de esta visita: los de la barra o, si ya navegó, los que guardó la primera página. */
export function utmDeLaVisita(): Record<string, string> | null {
  try {
    const barra = new URLSearchParams(window.location.search)
    const guardados = new URLSearchParams(
      window.sessionStorage.getItem(CLAVE_ENTRADA) ?? window.sessionStorage.getItem(CLAVE_PAUTA) ?? '',
    )
    // Si la barra trae utm, mandan enteros: no se mezclan con los de otra entrada.
    const fuente = CAMPOS.some((c) => barra.get(c)) ? barra : guardados
    const utm: Record<string, string> = {}
    for (const c of CAMPOS) {
      const v = fuente.get(c)
      if (v) utm[c] = v.slice(0, 200)
    }
    return Object.keys(utm).length ? utm : null
  } catch {
    return null
  }
}

/** Avisa el paso a Hilo. No espera ni tira: se manda aunque la persona salga de la página (WhatsApp). */
export function anotarPaso(paso: PasoPauta, detalle?: Record<string, string | number | boolean>): void {
  if (typeof window === 'undefined') return
  if (paso === 'emprendimiento_whatsapp' || paso === 'whatsapp_web') ultimoWhatsapp = Date.now()
  try {
    const cuerpo = JSON.stringify({ paso, utm: utmDeLaVisita(), pagina: window.location.pathname, detalle: detalle ?? {} })
    const enviado =
      typeof navigator.sendBeacon === 'function' &&
      navigator.sendBeacon('/api/pauta-paso', new Blob([cuerpo], { type: 'application/json' }))
    if (!enviado) {
      void fetch('/api/pauta-paso', { method: 'POST', headers: { 'content-type': 'application/json' }, body: cuerpo, keepalive: true }).catch(() => {})
    }
  } catch {
    /* best-effort */
  }
}

// ── EL WHATSAPP DE TODA LA WEB (David, 13-dic-2026) ──────────────────────────
// Dos cosas que pasan en un toque de verdad y nunca en un robot que recorre links:
//
// 1. El botón de una ficha que pasa por Hilo (/w/ficha/<id>) sale con la marca
//    `h`. Los rastreadores siguen el link tal cual está en la página, sin tocar:
//    llegan sin la marca y Hilo no los anota ni les gasta el turno a los agentes
//    (3 de cada 4 "toques" eran eso).
// 2. Cualquier otro botón que abre el WhatsApp de un agente (barrios, páginas
//    por ciudad) le avisa a Hilo que lo tocaron. El botón de la ficha y las
//    páginas de emprendimientos ya avisan lo suyo: no se cuenta dos veces.

let ultimoWhatsapp = 0

// Herramientas internas del equipo: ahí el WhatsApp va a un cliente, no es una consulta.
const INTERNAS = /^\/(admin|agentes|recursos|fichas|seleccion|propiedades-hilo|school|v)(\/|$)/

/** El link de la ficha que pasa por Hilo, con la marca de que lo tocó una persona. */
export function conMarcaDeToque(href: string): string {
  try {
    const url = new URL(href, window.location.origin)
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/w/ficha/')) return href
    url.searchParams.set('h', '1')
    return `${url.pathname}${url.search}`
  } catch {
    return href
  }
}

/** Una vez por carga (layout). Devuelve cómo apagarlo. */
export function escucharWhatsapp(): () => void {
  const marcar = (e: Event) => {
    const a = (e.target as HTMLElement | null)?.closest?.('a[href*="/w/ficha/"]') as HTMLAnchorElement | null
    if (!a) return
    const marcado = conMarcaDeToque(a.getAttribute('href') ?? '')
    if (marcado !== a.getAttribute('href')) a.setAttribute('href', marcado)
  }
  const avisar = (e: MouseEvent) => {
    // Si la ficha frenó el toque para pedir los datos, la consulta entra a Hilo por ahí.
    if (e.defaultPrevented || INTERNAS.test(window.location.pathname)) return
    const a = (e.target as HTMLElement | null)?.closest?.('a[href^="https://wa.me/"]') as HTMLAnchorElement | null
    // Con número: un wa.me sin número es "compartir", no una consulta.
    if (!a || !/^https:\/\/wa\.me\/\d{8,}/.test(a.href)) return
    if (a.closest('[data-toque-contado]')) return // el botón de la ficha lleva su propia cuenta
    if (Date.now() - ultimoWhatsapp < 400) return // ya lo avisó la página (emprendimientos)
    anotarPaso('whatsapp_web')
  }
  // La marca va en la bajada (antes de que el navegador siga el link), también
  // con el botón del medio y con "abrir en otra pestaña".
  const eventos = ['click', 'auxclick', 'contextmenu'] as const
  for (const ev of eventos) document.addEventListener(ev, marcar, true)
  // El aviso, al final de todo: después de los avisos propios de cada página.
  window.addEventListener('click', avisar)
  return () => {
    for (const ev of eventos) document.removeEventListener(ev, marcar, true)
    window.removeEventListener('click', avisar)
  }
}
