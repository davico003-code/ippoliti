import { archivosDelBarrio, assetDelBarrio } from './assets'

// Fotos WebP procesadas de /public/barrios/{slug}/. Devuelve los paths
// públicos ordenados: 01.webp es siempre la portada.
export function getBarrioFotos(slug: string): string[] {
  return archivosDelBarrio(slug)
    .filter((f) => /^\d{2}\.webp$/.test(f))
    .map((f) => `/barrios/${slug}/${f}`)
}

// Preview del plano (imagen) si fue generado junto al plano.pdf.
export function getPlanoPreviewUrl(slug: string): string | null {
  return assetDelBarrio(slug, 'plano-preview.webp')
}
