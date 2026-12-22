import type { Metadata } from 'next'
import Link from 'next/link'
import BreadcrumbJsonLd from '@/components/seo/BreadcrumbJsonLd'
import ExploradorColegios, { type ColegioConCerca } from '@/components/colegios/ExploradorColegios'
import { COLEGIOS, COLEGIOS_FUNES, NIVEL_LABEL, PADRON_FECHA, PADRON_URL, type Colegio } from '@/data/colegios-funes'
import { getBarriosHub } from '@/lib/barrios'
import { formatDistanceAR, haversineDistance } from '@/lib/geo'
import { formatPrice, generatePropertySlug, getMainPhoto, getProperties, sanitizeProperty, tituloVisible, type TokkoProperty } from '@/lib/tokko'

export const revalidate = 21600

const URL_PAGINA = 'https://siinmobiliaria.com/colegios-funes'
const TITULO = 'Colegios en Funes: mapa, niveles y direcciones'
const DESCRIPCION = `Los ${COLEGIOS_FUNES.length} colegios de Funes en el mapa: privados y públicos, jardín, primaria y secundaria, con dirección, teléfono y qué barrios quedan cerca.`

export const metadata: Metadata = {
  title: { absolute: `${TITULO} | SI INMOBILIARIA` },
  description: DESCRIPCION,
  alternates: { canonical: URL_PAGINA },
  openGraph: { title: TITULO, description: DESCRIPCION, url: URL_PAGINA, images: ['/og-image.jpg'], siteName: 'SI INMOBILIARIA', locale: 'es_AR', type: 'website' },
}

/** En línea recta: "cerca" es hasta 2 km. */
const RADIO_KM = 2

const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => haversineDistance(a.lat, a.lng, b.lat, b.lng)
const masCerca = <T extends { lat: number; lng: number }>(de: { lat: number; lng: number }, lista: T[]) =>
  lista.map((x) => ({ x, d: km(de, x) })).sort((a, b) => a.d - b.d)

/** Redondeada a 100 m: los puntos del mapa no dan para más precisión. */
const distancia = (d: number) => formatDistanceAR(Math.max(0.1, Math.round(d * 10) / 10)).replace(/,0 km$/, ' km')

/** Para vivir: afuera lo comercial y los lotes para desarrollar. */
const NO_ES_PARA_VIVIR = /comercial|desarrollo|galp[oó]n|\blocal\b|oficina|cochera en venta/i

async function enVenta() {
  // Sin catch en vivo: si el feed falla queda la última versión buena de la página.
  let props: TokkoProperty[] = []
  try {
    props = ((await getProperties()).objects ?? []).map(sanitizeProperty)
  } catch (e) {
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw e
  }
  // La misma propiedad suele estar publicada como casa y como lote: queda una sola.
  const vistos = new Set<string>()
  return props.flatMap((p) => {
    const lat = parseFloat(p.geo_lat ?? '')
    const lng = parseFloat(p.geo_long ?? '')
    const venta = (p.operations ?? []).some((o) => o.operation_type === 'Sale')
    if (!venta || !Number.isFinite(lat) || !Number.isFinite(lng) || NO_ES_PARA_VIVIR.test(tituloVisible(p) || '')) return []
    const punto = `${lat.toFixed(4)},${lng.toFixed(4)}`
    if (vistos.has(punto)) return []
    vistos.add(punto)
    return [{ p, lat, lng }]
  })
}

const FAQ: { q: string; a: string }[] = (() => {
  const de = (g: Colegio['gestion']) => COLEGIOS_FUNES.filter((c) => c.gestion === g)
  const con = (n: Colegio['niveles'][number], g: Colegio['gestion']) => de(g).filter((c) => c.niveles.includes(n)).map((c) => c.nombre)
  const lista = (xs: string[]) => `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`
  return [
    { q: '¿Cuántos colegios hay en Funes?', a: `${COLEGIOS_FUNES.length}: ${de('privado').length} privados y ${de('publico').length} públicos, contando los jardines de infantes, según el padrón oficial del ${PADRON_FECHA}.` },
    { q: '¿Qué colegios privados de Funes tienen secundaria?', a: `${lista(con('secundaria', 'privado'))}.` },
    { q: '¿Qué secundarias públicas hay en Funes?', a: `${lista(con('secundaria', 'publico'))}. La 728 tiene edificio propio en obra en Villa Elvira, con apertura prevista para marzo de 2027.` },
    { q: '¿Cuándo empiezan las clases en 2027?', a: 'En Santa Fe, el 1 de marzo para jardín, primaria y primer año de la secundaria. El resto de la secundaria empieza el 8 de marzo.' },
  ]
})()

export default async function ColegiosFunesPage() {
  const barrios = getBarriosHub()
  const venta = await enVenta()

  const colegios: ColegioConCerca[] = COLEGIOS.map((c) => ({
    ...c,
    barrios: masCerca(c, barrios).filter(({ d }) => d <= RADIO_KM).slice(0, 3).map(({ x, d }) => ({ href: `/barrios-privados/${x.slug}`, nombre: x.nombre, distancia: distancia(d) })),
    propiedades: masCerca(c, venta).filter(({ d }) => d <= RADIO_KM).slice(0, 3).map(({ x, d }) => ({
      href: `/propiedades/${generatePropertySlug(x.p)}`,
      titulo: tituloVisible(x.p) || x.p.address,
      precio: formatPrice(x.p),
      foto: getMainPhoto(x.p),
      distancia: distancia(d),
    })),
  }))

  const conPrimaria = COLEGIOS_FUNES.filter((c) => c.niveles.includes('primaria'))
  const porBarrio = barrios
    .map((b) => ({
      b,
      privado: masCerca(b, conPrimaria.filter((c) => c.gestion === 'privado'))[0],
      publico: masCerca(b, conPrimaria.filter((c) => c.gestion === 'publico'))[0],
    }))
    .sort((x, y) => x.b.nombre.localeCompare(y.b.nombre, 'es'))

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Colegios de Funes',
      numberOfItems: COLEGIOS_FUNES.length,
      itemListElement: COLEGIOS_FUNES.map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'School',
          name: c.nombre,
          description: `${c.gestion === 'privado' ? 'Privado' : 'Público'}: ${c.niveles.map((n) => NIVEL_LABEL[n].toLowerCase()).join(', ')}.`,
          address: { '@type': 'PostalAddress', streetAddress: c.direccion, addressLocality: 'Funes', addressRegion: 'Santa Fe', postalCode: 'S2132', addressCountry: 'AR' },
          geo: { '@type': 'GeoCoordinates', latitude: c.lat, longitude: c.lng },
          ...(c.telefono && { telephone: `+54 ${c.telefono.slice(1)}` }),
        },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
  ]

  const h2 = 'text-2xl font-bold text-gray-900 md:text-3xl'
  const raleway = { fontFamily: 'var(--font-raleway)' }

  return (
    <div className="min-h-screen bg-white">
      <BreadcrumbJsonLd items={[{ name: 'Inicio', url: 'https://siinmobiliaria.com' }, { name: 'Colegios en Funes', url: URL_PAGINA }]} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="mx-auto max-w-[1240px] px-6 py-12 md:px-10 md:py-16">
        <h1 className="text-3xl font-bold text-gray-900 md:text-[44px] md:leading-tight" style={raleway}>Colegios en Funes</h1>
        <p className="mb-8 mt-3 max-w-[60ch] text-lg text-gray-700">
          Son <span className="font-numeric">{COLEGIOS_FUNES.length}</span>, entre privados y públicos. Tocá uno para ver qué barrios y qué propiedades le quedan cerca.
        </p>

        <ExploradorColegios colegios={colegios} />

        <section className="mt-10">
          <h2 className={h2} style={raleway}>Qué primaria queda más cerca de cada barrio</h2>
          <table className="mt-6 w-full border-collapse text-left text-[15px]">
            <thead className="sr-only md:not-sr-only">
              <tr className="border-b border-gray-200 text-gray-600">
                <th scope="col" className="py-3 pr-4 font-semibold">Barrio</th>
                <th scope="col" className="py-3 pr-4 font-semibold">Privada</th>
                <th scope="col" className="py-3 font-semibold">Pública</th>
              </tr>
            </thead>
            <tbody>
              {porBarrio.map(({ b, privado, publico }) => (
                <tr key={b.slug} className="block border-b border-gray-200 py-4 md:table-row md:py-0">
                  <th scope="row" className="block text-[17px] font-bold md:table-cell md:py-3 md:pr-4 md:text-[15px]">
                    <Link href={`/barrios-privados/${b.slug}`} className="text-[#17613C] hover:underline">{b.nombre}</Link>
                  </th>
                  {([['Privada', privado], ['Pública', publico]] as const).map(([rotulo, { x, d }]) => (
                    <td key={rotulo} className="block pt-1 text-gray-800 md:table-cell md:py-3 md:pr-4">
                      <span className="text-gray-600 md:hidden">{rotulo}: </span>
                      {x.nombre} <span className="font-numeric whitespace-nowrap text-gray-600">a {distancia(d)}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="mt-16 max-w-[720px]">
          <h2 className={h2} style={raleway}>Preguntas frecuentes</h2>
          <dl className="mt-6 space-y-6">
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <dt className="text-[17px] font-bold text-gray-900">{q}</dt>
                <dd className="mt-1 text-base leading-relaxed text-gray-700">{a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-16">
          <h2 className={h2} style={raleway}>¿Ya elegiste el colegio?</h2>
          <p className="mt-2 max-w-[60ch] text-lg text-gray-700">Contanos cuál es y te mostramos qué hay en venta cerca.</p>
          <a
            href={`https://wa.me/5493413340916?text=${encodeURIComponent('Hola, busco una propiedad en Funes cerca de un colegio.')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex min-h-[48px] items-center rounded-full bg-[#17613C] px-8 text-base font-semibold text-white transition-colors hover:bg-[#0F3F26]"
          >
            Consultar
          </a>
        </section>

        <p className="mt-16 max-w-[80ch] text-sm leading-relaxed text-gray-600">
          Niveles, direcciones y teléfonos según el <a href={PADRON_URL} target="_blank" rel="noopener noreferrer" className="underline">padrón oficial de establecimientos educativos</a> del {PADRON_FECHA}. Las distancias son en línea recta. Las vacantes y la inscripción se consultan en cada colegio.
        </p>
      </div>
    </div>
  )
}
