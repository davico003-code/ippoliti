'use client'

// Una sola vez por carga: si la persona llegó por un link compartido
// (utm_medium=compartir), sus utm quedan para el resto de la visita y viajan
// con la consulta que haga después (lib/pauta-visita.ts → urlConUtmDePauta).

import { useEffect } from 'react'
import { marcarVisitaCompartida } from '@/lib/pauta-visita'
import { escucharWhatsapp, guardarUtmDeEntrada } from '@/lib/pauta-paso'

export default function CapturaCompartido() {
  useEffect(() => {
    marcarVisitaCompartida()
    // Y los utm de cualquier entrada (un anuncio a /tasar): para saber de dónde vino cada paso.
    guardarUtmDeEntrada()
    // El WhatsApp de toda la web: marca los toques de verdad y avisa los que Hilo no veía.
    return escucharWhatsapp()
  }, [])
  return null
}
