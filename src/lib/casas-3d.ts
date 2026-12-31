// Casas con modelo 3D para girar en la ficha (6-dic-2026, pedido de David:
// "convertir los planos de Hausing a un modelo como el de Galinda").
// Cada carpeta de /public/casas-3d/<clave>/ sale del plano de obra a escala:
// mod.json (paredes + nombres de ambientes), piso amoblado, plano y relieve
// por planta. La clave se busca por el id de la propiedad en la web.
const CASAS_3D: Record<number, string> = {
  7875941: 'cq', // Cadaqués, lote 231
}

/** Casas de una sola planta: el visor no muestra el selector de planta. */
export const CASAS_UNA_PLANTA = new Set<string>()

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
// `viva`: la portada se mueve (portada-viva.mp4 + su primer cuadro en portada-viva.webp). Se filma del mismo
// modelo; lleva adentro una foto de la ficha: si esa foto se cambia en Hilo, hay que volver a filmarla.
const RECORRIDOS_3D: { clave: string; web: number; hilo: string; visor?: true; viva?: true }[] = [
  { clave: 'duplex-ep', web: 900000736, hilo: 'ff81f271-5184-4c01-8389-2d677bec47ee', visor: true },
  { clave: 'lt', web: 900000642, hilo: '4b028c7c-4d40-4d5e-b995-d5504f7e00d5', visor: true, viva: true }, // Los Troncos
  { clave: 'pv', web: 900000540, hilo: 'dc39e849-6b4e-4ad2-8372-47d92bc8a858', visor: true, viva: true }, // Palos Verdes
  { clave: 'vl', web: 900000449, hilo: '425f3ec8-06b6-43dc-8120-eaf5d18a9799', visor: true, viva: true }, // Vida Lagoon
  { clave: 'fl', web: 8153191, hilo: '9cc03492-6771-4f92-b7b1-2ac0b4b170ff', visor: true, viva: true }, // Funes Lakes
  { clave: 'af', web: 900000072, hilo: 'fb7d756f-a406-4eea-9ffd-b4f91f48a38b', visor: true, viva: true }, // Aldea Fisherton
  { clave: 'vcc', web: 900000662, hilo: '59ad5786-4f3d-4893-948d-a9e32be7f0ce', visor: true, viva: true }, // Vida Club de Campo
  { clave: 'cad', web: 900000684, hilo: 'f7182e45-248b-4f65-b914-348fb1aa5981', visor: true, viva: true }, // Cadaqués
  { clave: 'x11', web: 7952928, hilo: '34d40d76-f9f4-4295-82fe-7098eaf8cbbc', visor: true, viva: true }, // Aldea Fisherton, condominio
  { clave: 'x10', web: 900000554, hilo: '07aee45d-20f5-470e-8d6c-d1fb4d8b2256', visor: true, viva: true }, // Casa de pasillo
  { clave: 'dt', web: 900000658, hilo: 'd30dcda5-fde6-44a3-b877-b3eb56474ca6', visor: true }, // Depto con terraza
  // Segunda tanda (8-dic-2026)
  { clave: 'agu', web: 900000634, hilo: 'e538128c-fa27-4955-8e48-3f7b09c290aa', visor: true, viva: true }, // Aguadas
  { clave: 'dfc', web: 8426610, hilo: '310d9184-e595-4e0e-9a4a-2b404b95d33b', visor: true, viva: true }, // Dúplex Funes centro
  { clave: 'd1f', web: 900000546, hilo: '8d0471fd-66cd-4fc2-befa-22d0700fe93d', visor: true, viva: true }, // Dúplex 1 dormitorio, Funes
  { clave: 'pdn', web: 7288517, hilo: '7336d649-03bd-4be4-aed1-55e47da45abe', visor: true, viva: true }, // Dúplex Paseo del Norte
  { clave: 'z7a', web: 900000641, hilo: '7ed6b7bd-61f7-4995-af85-4e91492796a1', visor: true, viva: true }, // Zona 7, Funes
  { clave: 'z7a', web: 900000640, hilo: '059aff40-ae94-4bb3-9b68-b04bd94331d1', visor: true, viva: true }, // la misma casa, publicada con otro lote
  { clave: 'z8f', web: 8356220, hilo: 'e1c60c19-31b6-4f93-804a-b28d8eee5eb0', visor: true, viva: true }, // Zona 8, Funes
  { clave: 'lta', web: 900000330, hilo: '0427615b-dfb9-4183-a9b1-a4ca9906ec38', visor: true, viva: true }, // Las Tardes, Roldán
  { clave: 'lte', web: 8069800, hilo: '87884b44-a8cd-4adf-9023-3beb0ddc131c', visor: true, viva: true }, // Las Tardes a estrenar, Roldán
  // Tanda 3: planos encontrados en la computadora y entre las fotos de la ficha.
  { clave: 'fhm', web: 8414511, hilo: '39c7d1fe-7598-44fa-b97d-d505ed0603b8', visor: true, viva: true }, // Funes Hills Miraflores
  { clave: 'bvi', web: 900000545, hilo: 'a8cb713c-361e-44fe-951b-b1df3227b56e', visor: true, viva: true }, // Barrio Vida
  { clave: 'smf', web: 900000610, hilo: 'b29c1a93-21b4-45fa-95d8-29916ef1265c', visor: true, viva: true }, // Funes Hills San Marino
  { clave: 'rsm', web: 6890652, hilo: '45ac4839-5c80-4967-8236-07cb3f007f28', visor: true, viva: true }, // San Martín 1200, Roldán
  { clave: 'rco', web: 5549268, hilo: '265c2a52-1076-4603-adf9-4bdbfd0cc13e', visor: true, viva: true }, // Cotos de la Alameda, Roldán
  { clave: 'rc3', web: 4424133, hilo: 'c946e98f-88dd-4556-b4a6-f8a367fd85ff', visor: true, viva: true }, // 9 de Julio, Roldán
  // Tanda 4: más casas de Roldán y una de Rosario.
  { clave: 'rad', web: 900000539, hilo: '5cc790ef-ab48-4c6b-8567-98183b6232e3', visor: true, viva: true }, // Acequias del Aire, Roldán
  { clave: 'rch', web: 900000722, hilo: '3e542b41-14d4-4548-ad44-19666a43aebc', visor: true, viva: true }, // Chalet centro, Roldán
  { clave: 'rrb', web: 7978266, hilo: '12cffe8e-e90c-4f89-b16b-cd5f92dcf6c2', visor: true, viva: true }, // Río Bermejo 794, Roldán
  { clave: 'rpl', web: 900000413, hilo: 'c22507f2-5b2e-445a-9f09-21c600cdbfc4', visor: true, viva: true }, // Casa con pileta en terraza, Rosario
  { clave: 'ss41', web: 900000756, hilo: 'dea581b0-b2f7-4810-b2e7-9b9b34775280', visor: true, viva: true }, // San Sebastián, Funes
  { clave: 'ci30', web: 900000757, hilo: '560b6c25-9d69-46d1-bf66-0210fbce5650', visor: true, viva: true }, // El Cielo, Roldán
  // Tanda 5 (24-dic-2026): dibujadas a escala desde las cotas del plano, con muebles de las casas ya hechas.
  { clave: 'cad', web: 900000689, hilo: '7f939450-b9b2-4949-a109-5ee009eaef3a', visor: true, viva: true }, // Cadaqués, la misma casa publicada en alquiler
  { clave: 'pdn', web: 7353250, hilo: '49c794d6-4ebd-48e6-8233-c7aa9fafcbd8', visor: true, viva: true }, // Dúplex Paseo del Norte, el otro aviso (mismas fotos y plano)
  { clave: 'lri', web: 900000743, hilo: 'a6677d03-81f2-4230-b01e-145aec682e38', visor: true, viva: true }, // Los Indios, Roldán
  { clave: 'sar', web: 900000730, hilo: '4ecba83c-255c-45db-8995-dfc4add7d8c8', visor: true, viva: true }, // Sarratea, barrio Houssay, Funes
  { clave: 'rcu', web: 900000755, hilo: '00413d2a-cd07-4516-a1f6-ec72f22c236a', visor: true, viva: true }, // Río Cuarto, Las Tardes, Roldán
  { clave: 'gal', web: 8163134, hilo: '3edb4756-a293-4997-9167-f60dd4524c61', visor: true, viva: true }, // Galindo, Funes
  { clave: 'ale', web: 900000611, hilo: '5b00c5c8-c45d-492c-a004-9a45db88d0c4', visor: true, viva: true }, // L. N. Alem, Zona 7, Funes
  { clave: 'ala', web: 900000759, hilo: '6cc57fe0-4f83-43d3-9e0b-945625391f63', visor: true, viva: true }, // Los Álamos, Funes
  { clave: 'fst', web: 7790286, hilo: '590577b0-7a46-4099-b387-bc3ad6973e2c', visor: true, viva: true }, // San Sebastián 1409, Funes Town
  // Venían con el modelo viejo dentro de la ficha; pasan al visor común para tener el botón «Ver fotos».
  { clave: 'v700', web: 7868679, hilo: 'e6707260-ab63-44ed-901e-0a0f89fcdb50', visor: true, viva: true }, // Vida Barrio Cerrado, 354 m² totales
  { clave: 'v690', web: 7865564, hilo: 'ca5ce2b1-a4e8-4d27-810f-2e40c1f5391c', visor: true, viva: true }, // Vida Barrio Cerrado, 430 m² totales
  { clave: 'v570', web: 7867761, hilo: '72f0e742-da08-4829-8a80-805ce5aebac4', visor: true }, // Vida Barrio Cerrado, lote 59, en una planta
  { clave: 'dm', web: 7879685, hilo: 'd151554d-ea2a-4699-a50f-3d0b4e45db82', visor: true, viva: true }, // Don Mateo, 306 m² totales
]

/** Dirección del modelo a pantalla completa de un recorrido. */
export function recorrido3dSrc(clave: string): string {
  const r = RECORRIDOS_3D.find((x) => x.clave === clave)
  return r?.visor ? `/casas-3d/visor.html#${clave}` : `/casas-3d/${clave}/index.html`
}

/** ¿La portada de este recorrido es la que se mueve? */
export function portadaViva(clave: string): boolean {
  return !!RECORRIDOS_3D.find((x) => x.clave === clave)?.viva
}

/** Carpeta del recorrido 3D de la propiedad de una ficha para compartir, o null. */
export function recorrido3dDe(propertyId: number | null | undefined, origen: string | null | undefined): string | null {
  const r = RECORRIDOS_3D.find((x) => x.web === Number(propertyId) || (!!origen && origen.includes(x.hilo)))
  return r ? r.clave : null
}
