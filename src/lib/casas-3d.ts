// Casas con modelo 3D para girar en la ficha (6-dic-2026, pedido de David:
// "convertir los planos de Hausing a un modelo como el de Galinda").
// Cada carpeta de /public/casas-3d/<clave>/ sale del plano de obra a escala:
// mod.json (paredes + nombres de ambientes), piso amoblado, plano y relieve
// por planta. La clave se busca por el id de la propiedad en la web.
const CASAS_3D: Record<number, string> = {
  7868679: 'v700', // Vida Barrio Cerrado, 354 m² totales
  7865564: 'v690', // Vida Barrio Cerrado, 430 m² totales
  7879685: 'dm', // Don Mateo, 306 m² totales
  7867761: 'v570', // Vida Barrio Cerrado, lote 59, en una planta
  7875941: 'cq', // Cadaqués, lote 231
}

/** Casas de una sola planta: el visor no muestra el selector de planta. */
export const CASAS_UNA_PLANTA = new Set(['v570'])

/** Carpeta del modelo 3D de la propiedad, o null si no tiene. */
export function casa3dDe(propertyId: number | string | null | undefined): string | null {
  const n = Number(propertyId)
  return Number.isFinite(n) ? CASAS_3D[n] ?? null : null
}

// Recorridos 3D de página propia (7-dic-2026, dúplex de Terrazas al Green: las
// dos plantas a la vez). Viven en /public/casas-3d/<clave>/index.html y la
// ficha para compartir los abre a pantalla completa. Se buscan por el id de la
// propiedad en la web o, si todavía no está publicada, por su id de Hilo
// (viene en el origen interno de la ficha).
const RECORRIDOS_3D: { clave: string; web: number; hilo: string }[] = [
  { clave: 'duplex-ep', web: 900000736, hilo: 'ff81f271-5184-4c01-8389-2d677bec47ee' },
]

/** Carpeta del recorrido 3D de la propiedad de una ficha para compartir, o null. */
export function recorrido3dDe(propertyId: number | null | undefined, origen: string | null | undefined): string | null {
  const r = RECORRIDOS_3D.find((x) => x.web === Number(propertyId) || (!!origen && origen.includes(x.hilo)))
  return r ? r.clave : null
}
