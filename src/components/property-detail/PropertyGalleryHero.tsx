'use client'

// Zillow-style gallery for desktop (1 big + 4 thumbs 2×2 in a 5-col grid at
// 440px tall) and a COMPACT hero for mobile (~280px tall).
//
// We keep two simple blocks guarded by md:hidden / hidden md:block because
// the two layouts are structurally different enough (mobile: single item,
// desktop: 5-col grid with row-span) that unifying forced a tall 2×2 thumb
// strip on mobile that filled the viewport.
//
// Celu (2-dic-2026, David): la portada es una foto fija y al tocarla se abren
// todas una abajo de la otra, "como en Instagram" (del 25-oct al 2-dic se
// deslizaba para el costado; lo pidió sacar). Compu: misma grilla, cada foto
// es un botón que abre el visor en ella.
import { useCallback, useEffect, useState } from 'react'
import Image from '@/components/Imagen'
import { Camera, Images } from 'lucide-react'
import type { TokkoProperty } from '@/lib/tokko'
import { usePropiedadConFoco } from '@/lib/usePropiedadConFoco'
import { getAllPhotos, getOperationType, operationBadgeColor, preciosPorOperacion, tituloVisible, translatePropertyType } from '@/lib/tokko'
import GaleriaDeslizable from './GaleriaDeslizable'


export default function PropertyGalleryHero({ property: propertyOriginal }: { property: TokkoProperty }) {
  // Mismo orden de carteles que el cuerpo de la ficha (la operación buscada primero).
  const property = usePropiedadConFoco(propertyOriginal)
  const photos = getAllPhotos(property)
  // Foto en la que está abierto el visor (null = cerrado).
  const [visor, setVisor] = useState<number | null>(null)
  const operation = getOperationType(property)
  // Venta Y alquiler a la vez → un cartel por operación (igual que el cuerpo de la ficha).
  const precios = preciosPorOperacion(property)
  const operaciones = precios.length > 1 ? precios.map(p => p.operacion) : operation ? [operation] : []
  const propType = translatePropertyType(property.type?.name)
  const address = property.fake_address || property.address

  // El visor se cuelga del <body>, no de acá.
  //
  // Cuando la ficha se abre como panel desde /propiedades, PropertyPanel la
  // envuelve en un contenedor con `md:-translate-x-1/2`. Un `transform` en un
  // ancestro hace que `position: fixed` se mida contra ESE contenedor y no
  // contra la pantalla: por eso la foto quedaba encajonada entre el listado y
  // el mapa, y la ✕ terminaba debajo del menú. Sacándolo al body, el visor
  // vuelve a ocupar la pantalla completa en los dos casos (panel y ficha).
  //
  // El bloqueo del scroll de la página, Escape y el Atrás del celu viven en el
  // visor (GaleriaDeslizable): se montan y desmontan con él.
  const [montado, setMontado] = useState(false)
  useEffect(() => setMontado(true), [])

  const n = photos.length
  const titulo = tituloVisible(property) || address
  const altFoto = (k: number) => `Foto ${k + 1} de ${n} de ${titulo}`

  // Celu (David, 2-dic-2026): "como en Instagram, no deben correrse para el
  // costado con el dedo". La portada es UNA foto fija; tocarla abre las fotos
  // una abajo de la otra (GaleriaDeslizable). No volver al carril horizontal.
  const cerrarVisor = useCallback(() => setVisor(null), [])

  if (n === 0) return null

  const thumbs = photos.slice(1, 5)
  const hasOverlaySlot = photos.length > 5

  // Carteles sobre la foto principal (mobile y desktop comparten el bloque).
  const badges = (
    // pointer-events-none: son carteles, no botones; así el dedo que arranca
    // encima de "VENTA" igual desliza la portada (y en la compu abre la foto).
    <div className="pointer-events-none absolute top-3 left-3 flex gap-1.5">
      {operaciones.map(op => (
        <span
          key={op}
          className="px-3 py-1 rounded-full text-[11px] font-bold uppercase text-white"
          style={{ background: operationBadgeColor(op) }}
        >
          {op}
        </span>
      ))}
      {propType && (
        <span
          className="px-3 py-1 bg-white/90 rounded-full text-[11px] font-bold uppercase"
          style={{ color: 'var(--theme-accent, #1A5C38)' }}
        >
          {propType}
        </span>
      )}
    </div>
  )

  return (
    <>
      {/* ── MOBILE: portada fija (~280px) y "Ver las N fotos" ── */}
      <div className="md:hidden">
        <div className="relative h-[280px] w-full overflow-hidden rounded-xl bg-gray-100">
          <button
            type="button"
            onClick={() => setVisor(0)}
            aria-label={n > 1 ? `Ver las ${n} fotos de ${titulo}` : altFoto(0)}
            className="relative block h-full w-full focus-visible:outline-offset-[-3px]"
          >
            <Image src={photos[0]} alt={altFoto(0)} fill className="object-cover" sizes="100vw" priority />
          </button>
          {badges}
          {n > 1 && (
            // Cartel, no botón aparte: toda la foto ya abre las fotos.
            <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-2 text-[12px] font-semibold text-gray-800 shadow-md backdrop-blur">
              <Camera className="h-4 w-4" aria-hidden="true" />
              Ver las <span className="font-numeric">{n}</span> fotos
            </span>
          )}
        </div>
      </div>

      {/* ── DESKTOP: Zillow 5-col grid (1 big + 4 thumbs 2×2) h-[440px] ── */}
      <div className="hidden md:block">
        <div className="grid grid-cols-5 grid-rows-2 gap-2 h-[440px] rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setVisor(0)}
            className="relative col-span-3 row-span-2 block h-full w-full cursor-pointer group overflow-hidden focus-visible:outline-offset-[-3px]"
          >
            <Image
              src={photos[0]}
              alt={altFoto(0)}
              fill
              className="object-cover group-hover:scale-[1.02] transition-transform duration-300"
              sizes="(min-width: 1024px) 60vw, 100vw"
              priority
            />
            {badges}
          </button>

          {Array.from({ length: 4 }).map((_, i) => {
            const photo = thumbs[i]
            const isLastSlot = i === 3
            if (!photo) return <div key={i} className="col-span-1 bg-gray-100" />
            // Abre en ESA foto: índice real en photos (el slot i es la foto i+1).
            const k = i + 1
            const conCartel = isLastSlot && hasOverlaySlot
            return (
              <button
                key={i}
                type="button"
                onClick={() => setVisor(k)}
                aria-label={conCartel ? `Ver las ${n} fotos de ${titulo}` : undefined}
                className="relative col-span-1 block h-full w-full cursor-pointer group overflow-hidden focus-visible:outline-offset-[-3px]"
              >
                <Image
                  src={photo}
                  alt={altFoto(k)}
                  fill
                  className="object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  sizes="20vw"
                />
                {conCartel && (
                  <div className="absolute inset-0 bg-black/55 flex items-center justify-center gap-1.5">
                    <Images className="w-4 h-4 text-white" aria-hidden="true" />
                    <span className="text-white text-sm font-semibold">Ver las <span className="font-numeric">{n}</span> fotos</span>
                  </div>
                )}
              </button>
            )
          })}
        </div>

        {/* Fallback button en desktop si no hay overlay slot (≤ 5 fotos) */}
        {photos.length > 1 && !hasOverlaySlot && (
          <div className="flex justify-end mt-3">
            <button
              type="button"
              onClick={() => setVisor(0)}
              className="inline-flex items-center gap-1.5 bg-white border border-gray-200 hover:border-gray-300 px-4 py-2 rounded-lg text-xs font-semibold text-gray-800 shadow-sm"
              style={{ fontFamily: "var(--font-raleway, 'Raleway'), system-ui, sans-serif" }}
            >
              <Images className="w-3.5 h-3.5" aria-hidden="true" /> Ver las <span className="font-numeric">{n}</span> fotos
            </button>
          </div>
        )}
      </div>

      {/* Visor a pantalla completa — compartido entre mobile y desktop. Se
          cuelga del <body> por portal (adentro de GaleriaDeslizable). */}
      {visor !== null && montado && (
        <GaleriaDeslizable fotos={photos} inicio={visor} titulo={titulo} onCerrar={cerrarVisor} />
      )}
    </>
  )
}
