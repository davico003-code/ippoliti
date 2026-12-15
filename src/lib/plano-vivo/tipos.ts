export type Punto = [number, number]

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
