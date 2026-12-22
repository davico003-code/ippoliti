// Página /tv — modo KIOSCO horizontal para televisor. Trae solo propiedades (los
// emprendimientos van en la parada, /tv-vertical) y
// deja que el cliente los cicle con animaciones en loop infinito.

import { esNavidad } from '../navidad'
import { getSlides } from '../tvData'
import TvKioskClient from './TvKioskClient'

// Refresca el stock cada 30 min (el cliente además recarga la página sola).
export const revalidate = 1800

export default async function TvPage() {
  const { slides, respaldos } = await getSlides()
  return <TvKioskClient slides={slides} respaldos={respaldos} navidad={esNavidad()} />
}
