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
// `web` es el id que trae el feed: las que vinieron de Tokko conservan el número viejo.
// Las que llevan `visor` usan el visor común (/casas-3d/visor.html#<clave>): tanda
// del 8-dic-2026, imagen clara + 3D para las propiedades con plano.
const RECORRIDOS_3D: { clave: string; web: number; hilo: string; visor?: true }[] = [
  { clave: 'duplex-ep', web: 900000736, hilo: 'ff81f271-5184-4c01-8389-2d677bec47ee' },
  { clave: 'lt', web: 900000642, hilo: '4b028c7c-4d40-4d5e-b995-d5504f7e00d5', visor: true }, // Los Troncos
  { clave: 'pv', web: 900000540, hilo: 'dc39e849-6b4e-4ad2-8372-47d92bc8a858', visor: true }, // Palos Verdes
  { clave: 'vl', web: 900000449, hilo: '425f3ec8-06b6-43dc-8120-eaf5d18a9799', visor: true }, // Vida Lagoon
  { clave: 'fl', web: 8153191, hilo: '9cc03492-6771-4f92-b7b1-2ac0b4b170ff', visor: true }, // Funes Lakes
  { clave: 'af', web: 900000072, hilo: 'fb7d756f-a406-4eea-9ffd-b4f91f48a38b', visor: true }, // Aldea Fisherton
  { clave: 'vcc', web: 900000662, hilo: '59ad5786-4f3d-4893-948d-a9e32be7f0ce', visor: true }, // Vida Club de Campo
  { clave: 'cad', web: 900000684, hilo: 'f7182e45-248b-4f65-b914-348fb1aa5981', visor: true }, // Cadaqués
  { clave: 'x11', web: 7952928, hilo: '34d40d76-f9f4-4295-82fe-7098eaf8cbbc', visor: true }, // Aldea Fisherton, condominio
  { clave: 'x10', web: 900000554, hilo: '07aee45d-20f5-470e-8d6c-d1fb4d8b2256', visor: true }, // Casa de pasillo
  { clave: 'dt', web: 900000658, hilo: 'd30dcda5-fde6-44a3-b877-b3eb56474ca6', visor: true }, // Depto con terraza
]

/** Dirección del modelo a pantalla completa de un recorrido. */
export function recorrido3dSrc(clave: string): string {
  const r = RECORRIDOS_3D.find((x) => x.clave === clave)
  return r?.visor ? `/casas-3d/visor.html#${clave}` : `/casas-3d/${clave}/index.html`
}

/** Carpeta del recorrido 3D de la propiedad de una ficha para compartir, o null. */
export function recorrido3dDe(propertyId: number | null | undefined, origen: string | null | undefined): string | null {
  const r = RECORRIDOS_3D.find((x) => x.web === Number(propertyId) || (!!origen && origen.includes(x.hilo)))
  return r ? r.clave : null
}
