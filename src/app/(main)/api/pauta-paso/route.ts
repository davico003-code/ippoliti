// POST /api/pauta-paso — un paso del tasador o un toque al WhatsApp de un
// emprendimiento (lib/pauta-paso.ts). La web no guarda nada: se lo avisa a HILO
// (servidor a servidor, con HILO_INGEST_SECRET) con el anuncio del que vino la
// visita. Best-effort: si HILO no responde, la página no se entera.
import { NextResponse } from 'next/server'
import { rateLimit } from '@/lib/feedback'

export const dynamic = 'force-dynamic'

const HILO_BASE = process.env.HILO_LEADS_URL || 'https://meethilo.com'
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|lighthouse/i
const PASOS = ['tasador_valor', 'tasador_formulario', 'tasador_pedido', 'emprendimiento_whatsapp', 'whatsapp_web']
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']

const listo = () => new NextResponse(null, { status: 204 })

function textoCorto(v: unknown, max: number): string | null {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null
}

export async function POST(req: Request) {
  const secret = process.env.HILO_INGEST_SECRET
  const userAgent = req.headers.get('user-agent') ?? ''
  if (!secret || BOT.test(userAgent)) return listo()

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const paso = textoCorto(body?.paso, 40)
  if (!paso || !PASOS.includes(paso)) return NextResponse.json({ error: 'paso inválido' }, { status: 400 })

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || null
  if (!(await rateLimit(ip ?? 'unknown', 'pauta-paso', 30, 60))) return listo()

  const utmCrudo = (body?.utm ?? null) as Record<string, unknown> | null
  const utm: Record<string, string> = {}
  for (const c of UTM) {
    const v = textoCorto(utmCrudo?.[c], 200)
    if (v) utm[c] = v
  }
  // Contexto corto y no personal (barrio, tipo, lugar del botón): a lo sumo 8 claves.
  const detalle: Record<string, string | number | boolean> = {}
  for (const [k, v] of Object.entries((body?.detalle ?? {}) as Record<string, unknown>).slice(0, 8)) {
    if (typeof v === 'string') detalle[k.slice(0, 40)] = v.slice(0, 120)
    else if (typeof v === 'number' || typeof v === 'boolean') detalle[k.slice(0, 40)] = v
  }

  try {
    await fetch(`${HILO_BASE}/api/public/pauta-paso`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-hilo-ingest-secret': secret },
      body: JSON.stringify({
        paso,
        utm: Object.keys(utm).length ? utm : null,
        pagina: textoCorto(body?.pagina, 300),
        detalle,
        ip,
        userAgent: userAgent.slice(0, 600),
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    })
  } catch {
    /* best-effort */
  }
  return listo()
}
