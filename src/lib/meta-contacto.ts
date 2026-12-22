// EL TOQUE TAMBIÉN POR NUESTRO SERVIDOR (David, 22-dic-2026). El Contact del
// píxel sale del navegador y algunos se pierden (bloqueadores, o el celu que se
// va a WhatsApp antes de mandarlo). El mismo aviso, con el mismo id, va a
// /api/meta-contacto → Hilo → Meta. Best-effort: nunca frena el botón.
export function avisarContactoAMeta(eventId: string, datos?: Record<string, string | number | string[]>): void {
  // Sin píxel configurado (vistas previas, local) no se le manda nada a Meta.
  if (!process.env.NEXT_PUBLIC_META_PIXEL_ID) return
  try {
    const cuerpo = JSON.stringify({ metaEventId: eventId, url: window.location.href, datos: datos ?? {} })
    if (navigator.sendBeacon?.('/api/meta-contacto', new Blob([cuerpo], { type: 'application/json' }))) return
    void fetch('/api/meta-contacto', { method: 'POST', headers: { 'content-type': 'application/json' }, body: cuerpo, keepalive: true }).catch(() => {})
  } catch {
    /* best-effort */
  }
}
