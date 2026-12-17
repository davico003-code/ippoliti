export type Punto = [number, number]

export interface CotaDibujo {
  metros: number
  medio: Punto
  /** Hacia afuera. */
  normal: Punto
}

export interface LadoDibujo extends CotaDibujo {
  frente: boolean
  compartido: boolean
}

/** En metros, con el frente abajo. Ver medidas.ts. */
export interface DibujoLote {
  ancho: number
  alto: number
  unidades: Array<{ lote: string; contorno: Punto[]; interior: Punto[]; ladosInterior: CotaDibujo[]; lados: LadoDibujo[] }>
  frente: number
  fondo: number | null
  rumbo: string
  esquina: boolean
  /** Grados que hay que girar una flecha que apunta arriba para que marque el norte. */
  norte: number
  retiros: { frente: number; resto: number } | null
}

export interface ItemPlano {
  id: number
  esLote: boolean
  /** Claves en el loteo; vacío = publicación sin lote ubicado. */
  lotes: string[]
  nombre: string
  titulo: string
  superficie: string | null
  m2: number | null
  precio: string
  monto: number | null
  moneda: string | null
  foto: string | null
  href: string
  contornos: Punto[][]
  /** En milésimas del ancho del plano (misma escala en x e y). */
  centro: Punto | null
  /** Solo en los barrios con mensura y cuando la superficie coincide. */
  dibujo: DibujoLote | null
}

export interface PlanoBarrioVivo {
  slug: string
  nombre: string
  /** Alto del plano en milésimas del ancho. */
  alto: number
  imagen: string
  imagenChica: string
  items: ItemPlano[]
}
