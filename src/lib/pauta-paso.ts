// PASOS QUE HILO TIENE QUE VER (David, 12-dic-2026: "si hacen clic en tasación,
// nosotros no nos enteramos").
//
// Hay pasos que no son una consulta pero dicen si un anuncio funciona: en el
// tasador (calculó un valor → abrió el pedido → lo mandó) y en la página de un
// emprendimiento (tocó el WhatsApp). Antes solo los veía Analytics. Ahora la web
// se los avisa a Hilo con el anuncio del que vino la visita.
//
// Best-effort y sin datos de la persona: si falla, la página no se entera.

export type PasoPauta = 'tasador_valor' | 'tasador_formulario' | 'tasador_pedido' | 'emprendimiento_whatsapp'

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
