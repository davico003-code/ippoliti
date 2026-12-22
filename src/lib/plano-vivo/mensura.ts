import 'server-only'
import type { Mensura } from './medidas'

/**
 * Barrios con mensura cargada en Hilo y cuántos grados (antihorarios) está
 * girado su plano respecto de ella. Vida Lagoon: medido sobre los 944 lotes.
 */
export const GIRO_DEL_PLANO: Record<string, number> = { 'vida-lagoon': 11.5 }

/**
 * Medidas de los lotes publicados. La mensura completa vive en Hilo (este
 * repositorio es público): se piden solo los que están en venta, servidor a
 * servidor. Si Hilo no contesta, los lotes van sin medidas.
 */
export async function getMensura(slug: string, lotes: string[]): Promise<Mensura | null> {
  const secret = process.env.HILO_INGEST_SECRET
  if (!Object.hasOwn(GIRO_DEL_PLANO, slug) || !lotes.length || !secret) return null
  const base = process.env.HILO_LEADS_URL || 'https://meethilo.com'
  const pedido = Array.from(new Set(lotes)).sort().join(',')
  try {
    const res = await fetch(`${base}/api/public/mensura?barrio=${slug}&lotes=${encodeURIComponent(pedido)}`, {
      headers: { 'x-hilo-ingest-secret': secret },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return ((await res.json()) as { lotes: Mensura }).lotes
  } catch (e) {
    console.warn('[plano-vivo] sin mensura, los lotes van sin medidas:', e instanceof Error ? e.message : e)
    return null
  }
}
