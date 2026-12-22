// Colegios de Funes. Nombre, gestión, niveles, dirección y teléfono salen del
// Padrón Oficial de Establecimientos Educativos (Ministerio de Capital Humano,
// archivo del 9-dic-2026, localidad FUNES, modalidad común); las coordenadas,
// de OpenStreetMap. NO agregar un colegio que no esté en el padrón: la nota
// vieja del blog nombraba cuatro que no figuran en Funes.
// Cada institución es UNA fila aunque el padrón la parta por nivel.

export type NivelColegio = 'maternal' | 'jardin' | 'primaria' | 'secundaria'

export interface Colegio {
  id: string
  nombre: string
  /** Números oficiales, como figuran en el padrón. */
  numeros: string
  gestion: 'privado' | 'publico'
  niveles: NivelColegio[]
  direccion: string
  telefono?: string
  lat: number
  lng: number
  nota?: string
  /** Localidad, solo para los que NO están en Funes. */
  fuera?: string
}

export const PADRON_FECHA = '9 de diciembre de 2026'
export const PADRON_URL =
  'https://www.argentina.gob.ar/educacion/evaluacion-e-informacion-educativa/padron-oficial-de-establecimientos-educativos'

export const NIVEL_LABEL: Record<NivelColegio, string> = {
  maternal: 'Maternal',
  jardin: 'Jardín',
  primaria: 'Primaria',
  secundaria: 'Secundaria',
}

export const COLEGIOS: Colegio[] = [
  // ── Privados ──
  { id: 'joan-miro', nombre: 'Colegio Joan Miró', numeros: 'N.º 1461 y 3191', gestion: 'privado', niveles: ['maternal', 'jardin', 'primaria', 'secundaria'], direccion: 'Rondeau 775; secundaria en Mattietto 577', telefono: '0341 493-6094', lat: -32.90553, lng: -60.79724 },
  { id: 'maria-auxiliadora', nombre: 'Colegio María Auxiliadora', numeros: 'N.º 1151 y 3170', gestion: 'privado', niveles: ['jardin', 'primaria', 'secundaria'], direccion: 'Buenos Aires 1222', telefono: '0341 493-2752', lat: -32.91336, lng: -60.80388 },
  { id: 'nazaret', nombre: 'Colegio Nazaret', numeros: 'N.º 1335 y 8171', gestion: 'privado', niveles: ['jardin', 'primaria', 'secundaria'], direccion: 'General Paz 1632', telefono: '0341 493-6160', lat: -32.91458, lng: -60.80971 },
  { id: 'sol-de-funes', nombre: 'Colegio Sol de Funes', numeros: 'N.º 1469, 1466 y 3121', gestion: 'privado', niveles: ['maternal', 'jardin', 'primaria', 'secundaria'], direccion: 'Ruta 9 km 320, entre Galindo y Estado de Israel', telefono: '0341 493-7272', lat: -32.9202, lng: -60.82224 },
  { id: 'arino', nombre: 'Colegio Ingeniero Raúl Arino', numeros: 'N.º 1509 y 3183', gestion: 'privado', niveles: ['maternal', 'jardin', 'primaria', 'secundaria'], direccion: 'Hipólito Yrigoyen, entre Av. Illia y la colectora de la autopista', telefono: '0341 402-4446', lat: -32.93136, lng: -60.81328 },
  { id: 'montessori-funes', nombre: 'Colegio Montessori Funes', numeros: 'N.º 1515 y 3203', gestion: 'privado', niveles: ['maternal', 'jardin', 'primaria', 'secundaria'], direccion: 'Rodríguez 6117', telefono: '0341 645-8864', lat: -32.92949, lng: -60.8645 },
  { id: 'cocoon', nombre: 'Montessori Cocoon', numeros: 'N.º 1521', gestion: 'privado', niveles: ['maternal', 'jardin', 'primaria'], direccion: 'Ruta 9 (Av. Córdoba) 4115', telefono: '0341 493-4254', lat: -32.91769, lng: -60.84 },
  { id: 'karmel', nombre: 'Karmel Montessori', numeros: 'N.º 1503', gestion: 'privado', niveles: ['maternal', 'jardin', 'primaria'], direccion: 'Colectora Av. Córdoba 980', telefono: '0341 493-1437', lat: -32.92238, lng: -60.80341 },
  { id: 'cuatro-elementos', nombre: '4 Elementos Bauhaus Montessori', numeros: 'N.º 1516', gestion: 'privado', niveles: ['maternal', 'jardin', 'primaria'], direccion: 'Colectora Av. Córdoba 1407', telefono: '0341 596-9715', lat: -32.9223, lng: -60.8088 },
  { id: 'fines', nombre: 'Colegio Privado Fines', numeros: 'N.º 1525', gestion: 'privado', niveles: ['maternal', 'jardin', 'primaria'], direccion: 'Lomas de Ávila 1076, Funes City', telefono: '0341 311-2092', lat: -32.90782, lng: -60.80086 },
  { id: 'planetary', nombre: 'Planetary School', numeros: 'N.º 3202', gestion: 'privado', niveles: ['secundaria'], direccion: 'Almafuerte 2592', lat: -32.92162, lng: -60.83737 },

  // ── Públicos ──
  { id: 'jardin-101', nombre: 'Jardín José Pedroni', numeros: 'N.º 101', gestion: 'publico', niveles: ['jardin'], direccion: 'Montevideo 1437', telefono: '0341 493-1168', lat: -32.9145, lng: -60.8071 },
  { id: 'jardin-349', nombre: 'Jardín de Infantes 349', numeros: 'N.º 349', gestion: 'publico', niveles: ['jardin'], direccion: 'José Ingenieros 4715, esquina Los Tizones', telefono: '0341 231-0822', lat: -32.92236, lng: -60.84872 },
  { id: 'jardin-362', nombre: 'Jardín de Infantes 362', numeros: 'N.º 362', gestion: 'publico', niveles: ['jardin'], direccion: 'Vélez Sarsfield 675', telefono: '0341 231-2362', lat: -32.91085, lng: -60.79428 },
  { id: 'herrera', nombre: 'Escuela Doctor Antonio Herrera', numeros: 'N.º 125', gestion: 'publico', niveles: ['primaria'], direccion: 'Angelomé 1382', telefono: '0341 493-1286', lat: -32.91304, lng: -60.81055 },
  { id: 'jose-ingenieros', nombre: 'Escuela José Ingenieros', numeros: 'N.º 1061', gestion: 'publico', niveles: ['primaria'], direccion: 'Espora 4221', telefono: '0341 493-4000', lat: -32.92151, lng: -60.84109 },
  { id: 'berni', nombre: 'Escuela Antonio Berni', numeros: 'N.º 1388', gestion: 'publico', niveles: ['primaria'], direccion: 'Mitre 2191', telefono: '0341 493-0880', lat: -32.92547, lng: -60.80111 },
  { id: 'favaloro', nombre: 'Escuela Dr. René Favaloro', numeros: 'N.º 1397', gestion: 'publico', niveles: ['primaria'], direccion: 'Vélez Sarsfield 535', telefono: '0341 493-0717', lat: -32.91075, lng: -60.79377 },
  { id: 'malvinas', nombre: 'Secundaria Malvinas Argentinas', numeros: 'N.º 398', gestion: 'publico', niveles: ['secundaria'], direccion: 'Candelaria 1987', telefono: '0341 493-6616', lat: -32.91971, lng: -60.81276 },
  { id: 'ameghino', nombre: 'Secundaria Florentino Ameghino', numeros: 'N.º 727', gestion: 'publico', niveles: ['secundaria'], direccion: 'José Ingenieros 3793', telefono: '0341 231-0294', lat: -32.92202, lng: -60.83447 },
  { id: 'secundaria-728', nombre: 'Secundaria 728', numeros: 'N.º 728', gestion: 'publico', niveles: ['secundaria'], direccion: 'Buenos Aires 1510, predio del Polideportivo', telefono: '0341 231-0368', lat: -32.91273, lng: -60.80719, nota: 'Tiene edificio propio en obra en Villa Elvira, con apertura prevista para marzo de 2027.' },
  { id: 'liceo', nombre: 'Liceo Aeronáutico Militar', numeros: 'Escuela N.º 3', gestion: 'publico', niveles: ['secundaria'], direccion: 'Av. Fuerza Aérea 1901', telefono: '0341 493-3990', lat: -32.93266, lng: -60.8171 },

  // ── Cerca, fuera de Funes ──
  { id: 'los-arroyos', nombre: 'Colegio Los Arroyos', numeros: 'N.º 1234 y 8239', gestion: 'privado', niveles: ['primaria', 'secundaria'], direccion: 'Real 9450', telefono: '0341 525-4800', lat: -32.91851, lng: -60.77, fuera: 'Fisherton, Rosario' },
  { id: 'mirasoles', nombre: 'Colegio Mirasoles', numeros: 'N.º 1237 y 8240', gestion: 'privado', niveles: ['primaria', 'secundaria'], direccion: 'Schweitzer 9351', telefono: '0341 528-6777', lat: -32.91544, lng: -60.77039, fuera: 'Fisherton, Rosario' },
  { id: 'stevenson', nombre: 'Colegio Stevenson', numeros: 'N.º 1518 y 3193', gestion: 'privado', niveles: ['primaria', 'secundaria'], direccion: 'Bv. Tierra de Sueños 3049', telefono: '0341 300-5265', lat: -32.94052, lng: -60.88313, fuera: 'Roldán' },
]

export const COLEGIOS_FUNES = COLEGIOS.filter((c) => !c.fuera)
