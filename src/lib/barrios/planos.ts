import { assetDelBarrio } from './assets'

// Si el barrio tiene plano.pdf devolvemos la URL pública. Si no, null para que
// el componente muestre fallback "pedir por WhatsApp".
export function getPlanoUrl(slug: string): string | null {
  return assetDelBarrio(slug, 'plano.pdf')
}

// Plano técnico de loteo (lotes numerados con medidas), opcional, en
// /public/barrios/{slug}/plano-loteo.pdf. Se ofrece como segunda descarga.
export function getPlanoLoteoUrl(slug: string): string | null {
  return assetDelBarrio(slug, 'plano-loteo.pdf')
}
