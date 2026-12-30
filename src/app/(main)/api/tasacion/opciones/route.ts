import { NextResponse } from 'next/server'
import { opcionesTasar } from '@/lib/seo/tasar'
import { cargarTasar } from '@/lib/tasador/cargar-tasar'

// GET /api/tasacion/opciones — los barrios y los números del tasador (lo mismo
// que /tasar manda en la página) para "Si vendo la mía, ¿cuánto me falta?" de la
// ficha: se piden recién cuando la persona abre la hoja, no en cada ficha.
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const { tasador, indice } = await cargarTasar()
    return NextResponse.json(
      { opciones: opcionesTasar(indice), modelo: { curvaEdad: tasador.modelo.curvaEdad, beta: tasador.modelo.beta } },
      { headers: { 'cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400' } },
    )
  } catch (err) {
    console.error('[tasacion/opciones]', err)
    return NextResponse.json({ error: 'No pudimos cargar los barrios.' }, { status: 502, headers: { 'cache-control': 'no-store' } })
  }
}
