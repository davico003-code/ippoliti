import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { tituloConMarca } from '@/lib/seo/metas'
import BreadcrumbJsonLd from '@/components/seo/BreadcrumbJsonLd'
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
  const lugar = /funes/i.test(plano.nombre) ? plano.nombre : `${plano.nombre}, Funes`
  const title = tituloConMarca(`Plano de ${lugar} con lotes disponibles`)
  const description = `El plano de ${plano.nombre} con todo lo disponible marcado en su lugar: precio y superficie de cada uno.`
  return {
    title,
    description,
    alternates: { canonical: `https://siinmobiliaria.com/barrios-privados/${plano.slug}/disponibles` },
    openGraph: { title, description, url: `https://siinmobiliaria.com/barrios-privados/${plano.slug}/disponibles`, images: ['/og-image.jpg'] },
  }
}

export default async function DisponiblesPage({ params }: { params: { slug: string } }) {
  const plano = await getPlanoVivo(params.slug)
  if (!plano) notFound()
  const base = 'https://siinmobiliaria.com'
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Inicio', url: base },
          { name: 'Barrios cerrados', url: `${base}/barrios-privados` },
          { name: plano.nombre, url: `${base}/barrios-privados/${plano.slug}` },
          { name: 'Disponibles', url: `${base}/barrios-privados/${plano.slug}/disponibles` },
        ]}
      />
      <PlanoVivo plano={plano} />
    </>
  )
}
