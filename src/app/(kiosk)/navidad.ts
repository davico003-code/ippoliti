// Temporada navideña de las teles (David, 22-dic-2026): la decoración se prende
// sola el 8 de diciembre y se va el 7 de enero, hora de Argentina. La página se
// rehace cada 30 min, así que la tele la toma sin que nadie la toque.
export function esNavidad(ahora: Date = new Date()): boolean {
  const ar = new Date(ahora.getTime() - 3 * 60 * 60 * 1000) // UTC-3 fijo
  const mes = ar.getUTCMonth() + 1
  const dia = ar.getUTCDate()
  return (mes === 12 && dia >= 8) || (mes === 1 && dia <= 6)
}
