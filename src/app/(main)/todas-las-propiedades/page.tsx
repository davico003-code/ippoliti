// Todas las publicadas en una sola lista de texto, por ciudad y barrio. El
// listado de /propiedades muestra las primeras y carga el resto al bajar: 52
// fichas no tenían ni un link en el HTML del sitio (rastreo del 22-dic-2026) y
// los buscadores solo las conocían por el mapa del sitio.

import type { Metadata } from 'next'
import Link from 'next/link'
import BreadcrumbJsonLd from '@/components/seo/BreadcrumbJsonLd'
import { formatPrice, generatePropertySlug, getProperties, sanitizeProperty, tituloVisible, type TokkoProperty } from '@/lib/tokko'
import { resolverUbicacion } from '@/lib/ubicacion'

export const revalidate = 3600

const URL_PAGINA = 'https://siinmobiliaria.com/todas-las-propiedades'
const TITULO = 'Todas las propiedades por zona'
const DESCRIPCION = 'La lista completa de casas, departamentos, lotes y locales de SI INMOBILIARIA en Funes, Roldán, Rosario y alrededores, ordenada por ciudad y barrio.'

export const metadata: Metadata = {
  title: `${TITULO} | SI INMOBILIARIA`,
  description: DESCRIPCION,
  alternates: { canonical: URL_PAGINA },
  openGraph: { title: TITULO, description: DESCRIPCION, url: URL_PAGINA, images: ['/og-image.jpg'], siteName: 'SI INMOBILIARIA', type: 'website' },
}

const PRIMERO = ['Funes', 'Roldán', 'Rosario']
const orden = (c: string) => (PRIMERO.includes(c) ? PRIMERO.indexOf(c) : PRIMERO.length)

function porZona(props: TokkoProperty[]) {
  const ciudades = new Map<string, Map<string, TokkoProperty[]>>()
  for (const p of props) {
    const { ciudad, barrio } = resolverUbicacion(p)
    const c = ciudad ?? 'Otras zonas'
    const b = barrio ?? ''
    const barrios = ciudades.get(c) ?? new Map<string, TokkoProperty[]>()
    barrios.set(b, [...(barrios.get(b) ?? []), p])
    ciudades.set(c, barrios)
  }
  return Array.from(ciudades.entries())
    .sort(([a], [b]) => orden(a) - orden(b) || a.localeCompare(b, 'es'))
    .map(([ciudad, barrios]) => ({
      ciudad,
      // Primero los barrios; lo que no tiene barrio cargado, al final.
      barrios: Array.from(barrios.entries()).sort(([a], [b]) => Number(!a) - Number(!b) || a.localeCompare(b, 'es')),
    }))
}

export default async function TodasLasPropiedadesPage() {
  // Sin catch: si el feed falla, queda la última lista buena en vez de una vacía.
  // (Al compilar no hay una anterior: ahí no se corta la publicación.)
  let props: TokkoProperty[] = []
  try {
    props = ((await getProperties()).objects ?? []).map(sanitizeProperty)
  } catch (e) {
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw e
  }
  const zonas = porZona(props)

  return (
    <div className="min-h-screen bg-white">
      <BreadcrumbJsonLd items={[{ name: 'Inicio', url: 'https://siinmobiliaria.com' }, { name: TITULO, url: URL_PAGINA }]} />
      <div className="mx-auto max-w-[1240px] px-6 py-14 md:px-10 md:py-20">
        <h1 className="text-3xl font-bold text-gray-900 md:text-[40px]" style={{ fontFamily: 'var(--font-raleway)' }}>{TITULO}</h1>
        <p className="mt-3 text-lg text-gray-600">
          <span className="font-numeric">{props.length}</span> propiedades en venta y alquiler. Si preferís verlas con fotos y mapa,{' '}
          <Link href="/propiedades" className="font-semibold text-[#17613C] hover:underline">usá el buscador</Link>.
        </p>
        {zonas.map(({ ciudad, barrios }) => (
          <section key={ciudad} className="mt-12">
            <h2 className="text-2xl font-bold text-gray-900" style={{ fontFamily: 'var(--font-raleway)' }}>{ciudad}</h2>
            <div className="mt-5 gap-10 md:columns-2">
              {barrios.map(([barrio, lista]) => (
                <div key={barrio || 'sin-barrio'} className="mb-7 break-inside-avoid">
                  <h3 className="text-base font-bold text-gray-900">{barrio || (barrios.length > 1 ? `Más en ${ciudad}` : ciudad)}</h3>
                  <ul className="mt-1">
                    {lista.map((p) => (
                      <li key={p.id}>
                        <Link href={`/propiedades/${generatePropertySlug(p)}`} prefetch={false} className="block py-2 text-[15px] leading-snug text-gray-700 hover:text-[#17613C] hover:underline">
                          {tituloVisible(p) || p.address} · <span className="font-numeric whitespace-nowrap">{formatPrice(p)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
