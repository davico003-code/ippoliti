// POST /api/meta-contacto — el toque a WhatsApp, llamar o pedir visita que ya
// disparó el píxel (lib/meta-contacto.ts), con las cookies de Meta. Se lo pasa a
// HILO, que tiene la llave de Meta. La web no guarda nada; best-effort.
import { NextResponse, type NextRequest } from 'next/server'
import { rateLimit } from '@/lib/feedback'
import { metaDeLaConsulta } from '@/lib/meta-capi'

export const dynamic = 'force-dynamic'

const HILO_BASE = process.env.HILO_LEADS_URL || 'https://meethilo.com'
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|lighthouse/i
const SITIO = /^https:\/\/(www\.)?siinmobiliaria\.com\//

const listo = () => new NextResponse(null, { status: 204 })
const corto = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)

export async function POST(req: NextRequest) {
  const secret = process.env.HILO_INGEST_SECRET
  if (!secret || BOT.test(req.headers.get('user-agent') ?? '')) return listo()

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const url = corto(body?.url, 2000)
  if (!body || !url || !SITIO.test(url)) return listo()
  const meta = metaDeLaConsulta(req, body, url)
  if (!meta?.eventId) return listo()
  if (!(await rateLimit(meta.ip ?? 'unknown', 'meta-contacto', 30, 60))) return listo()

  const d = (body.datos ?? {}) as Record<string, unknown>
  const ids = Array.isArray(d.content_ids) ? d.content_ids.slice(0, 10).map((x) => String(x).slice(0, 40)) : null
  try {
    const res = await fetch(`${HILO_BASE}/api/public/meta-contacto`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-hilo-ingest-secret': secret },
      body: JSON.stringify({
        meta,
        // El clic del anuncio, por si el navegador no dejó la cookie _fbc.
        fbclid: corto(new URL(url).searchParams.get('fbclid'), 300),
        datos: {
          content_ids: ids,
          content_name: corto(d.content_name, 200),
          content_type: corto(d.content_type, 40),
          content_category: corto(d.content_category, 40),
        },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) console.warn('[meta-contacto] Hilo no-ok:', res.status)
  } catch (err) {
    console.warn('[meta-contacto] Hilo no respondió:', err)
  }
  return listo()
}
