// "SI VENDO LA MÍA, ¿CUÁNTO ME FALTA?" (David, 30-dic-2026): la cuenta entre lo
// que vale la propiedad de la persona (el mismo número de /tasar, con su banda)
// y el precio de la que está mirando. Sin imports: se prueba sola.

export type Falta =
  /** Vendiendo la suya no llega: faltan `monto` (entre `min` y `max`; min 0 = puede alcanzarle). */
  | { caso: 'falta'; monto: number; min: number; max: number }
  /** Le alcanza: quedan `monto` (entre `min` y `max`; `faltaria` > 0 = si la vende abajo de la banda, le falta). */
  | { caso: 'alcanza'; monto: number; min: number; max: number; faltaria: number }

export function cuantoFalta(precio: number, r: { valor: number; desde: number; hasta: number }): Falta {
  const dif = precio - r.valor
  if (dif > 0) return { caso: 'falta', monto: dif, min: Math.max(0, precio - r.hasta), max: precio - r.desde }
  return { caso: 'alcanza', monto: r.valor - precio, min: Math.max(0, r.desde - precio), max: r.hasta - precio, faltaria: Math.max(0, precio - r.desde) }
}

const usd = (x: number) => `USD ${x.toLocaleString('es-AR')}`

/** El renglón de abajo del número: hasta dónde se puede mover. */
export function rangoEnPalabras(f: Falta): string {
  if (f.caso === 'falta') {
    return f.min > 0
      ? `Entre ${usd(f.min)} y ${usd(f.max)}, según en cuánto se venda la tuya.`
      : `Según en cuánto se venda la tuya, puede alcanzarte o faltarte hasta ${usd(f.max)}.`
  }
  if (f.faltaria > 0) {
    return f.max > 0
      ? `Según en cuánto se venda la tuya, pueden quedarte hasta ${usd(f.max)} o faltarte hasta ${usd(f.faltaria)}.`
      : `Según en cuánto se venda la tuya, puede faltarte hasta ${usd(f.faltaria)}.`
  }
  return f.min > 0 ? `Entre ${usd(f.min)} y ${usd(f.max)}, según en cuánto se venda la tuya.` : `Hasta ${usd(f.max)}, según en cuánto se venda la tuya.`
}
