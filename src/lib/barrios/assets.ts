import ASSETS from '@/data/barrios-assets.json'

/** Archivos de /public/barrios/{slug}/ (los lista scripts/barrios-assets.mjs). */
export function archivosDelBarrio(slug: string): string[] {
  return (ASSETS as Record<string, string[]>)[slug] ?? []
}

/** URL pública de un archivo del barrio, o null si no lo tiene. */
export function assetDelBarrio(slug: string, archivo: string): string | null {
  return archivosDelBarrio(slug).includes(archivo) ? `/barrios/${slug}/${archivo}` : null
}
