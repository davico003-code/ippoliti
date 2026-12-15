import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import PlanoVivo from '@/components/plano-vivo/PlanoVivo'
import { BARRIOS_CON_PLANO_VIVO, getPlanoVivo } from '@/lib/plano-vivo'

// El stock sale del Data Cache con el tag que Hilo invalida en cada cambio.
export const revalidate = 300
export const dynamicParams = false

export function generateStaticParams() {
  return BARRIOS_CON_PLANO_VIVO.map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const plano = await getPlanoVivo(params.slug)
  if (!plano) return {}
  const title = `Disponibles en ${plano.nombre}, Funes | SI INMOBILIARIA`
  const description = `El plano de ${plano.nombre} con todo lo disponible marcado en su lugar: precio y superficie de cada uno.`
  return {
    title,
    description,
    // Prueba: fuera de Google hasta que reemplace a la vista del barrio.
    robots: { index: false, follow: true },
    openGraph: { title, description, url: `https://siinmobiliaria.com/barrios-privados/${plano.slug}/disponibles`, images: ['/og-image.jpg'] },
  }
}

export default async function DisponiblesPage({ params }: { params: { slug: string } }) {
  const plano = await getPlanoVivo(params.slug)
  if (!plano) notFound()
  return <PlanoVivo plano={plano} />
}
