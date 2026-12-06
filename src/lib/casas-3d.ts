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
