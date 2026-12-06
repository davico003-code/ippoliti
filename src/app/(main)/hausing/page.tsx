import type { Metadata } from "next"
import Image from "@/components/Imagen"
import Link from "next/link"
import { getPropertyById, formatPrice, generatePropertySlug } from "@/lib/tokko"
import type { TokkoProperty } from "@/lib/tokko"
import {
  HAUSING_PROPERTY_IDS,
  ESTANDAR_HAUSING,
  fichaBarrio,
  fichaDe,
  ordenBarrio,
  precioVentaUsd,
  type FichaHausing,
  type HausingBarrio,
} from "@/lib/hausing"
import HausingWhatsLink from "@/components/hausing/HausingWhatsLink"
import ElegiTuCasa, { type CasaHausing } from "@/components/hausing/ElegiTuCasa"
import BreadcrumbJsonLd from "@/components/seo/BreadcrumbJsonLd"
import "@/components/hausing/hausing.css"

// Hausing (dic-2026): el impacto de la "Colección" (negro, fotos a sangre,
// tipografía fina a gran escala) con el uso de la versión funcional: un
// escenario a pantalla completa que pasa de casa en casa, cada una se abre con
// un toque sin salir de la página, y cada cosa aparece UNA sola vez.
// Todo lo que se ve de cada casa sale de su ficha en HILO y los datos de cada
// barrio de nuestra base (lib/hausing.ts).

export const metadata: Metadata = {
  title: "Hausing — Casas de autor en los barrios más exclusivos de Funes",
  description:
    "Casas Hausing en venta en Funes Hills Cadaqués, Vida y Don Mateo. Pileta propia, losa radiante y aberturas con DVH. Fotos, ficha de cada casa, datos de cada barrio y visitas con SI INMOBILIARIA.",
  alternates: { canonical: "https://siinmobiliaria.com/hausing" },
  openGraph: {
    title: "Casas Hausing en Funes",
    description: "Casas Hausing en los barrios más exclusivos de Funes. Comercializa SI INMOBILIARIA.",
    url: "https://siinmobiliaria.com/hausing",
    images: ["/og-image.jpg"],
  },
}

export const revalidate = 21600

const PALABRAS = ["Cero", "Una", "Dos", "Tres", "Cuatro", "Cinco", "Seis", "Siete", "Ocho", "Nueve", "Diez"]
const nf = (n: number) => n.toLocaleString("es-AR")
const TEL = "+5493413340916"
const TEL_LABEL = "341 334-0916"
const MENSAJE_GENERAL = "Hola, quiero coordinar una visita a las casas Hausing."

// "Cadaqués, Vida y Don Mateo"
function lista(xs: string[]): string {
  return xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}` : xs[0] ?? ""
}

function casaDe(property: TokkoProperty, ficha: FichaHausing): CasaHausing {
  const titulo = property.publication_title || property.address
  const barrio = ficha.barrio
  const construida = ficha.construida ? Math.round(ficha.construida) : null
  const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios)
  return {
    id: property.id,
    slug: generatePropertySlug(property),
    titulo,
    nombre: ficha.identificador || titulo,
    barrioKey: barrio?.key ?? null,
    barrioNombre: barrio?.nombre ?? null,
    barrioHref: barrio?.href ?? null,
    estado: ficha.estado,
    fotos: ficha.fotos,
    precio: formatPrice(property),
    resumen: [
      ...(construida ? [[`${nf(construida)} m²`, "totales"] as [string, string]] : []),
      ...(ficha.lote ? [[`${nf(ficha.lote)} m²`, "de lote"] as [string, string]] : []),
      ...(ficha.dormitorios
        ? [[String(ficha.dormitorios), plural(ficha.dormitorios, "dormitorio", "dormitorios")] as [string, string]]
        : []),
      ...(ficha.banos ? [[String(ficha.banos), plural(ficha.banos, "baño", "baños")] as [string, string]] : []),
    ],
    ficha: [
      ...(construida ? [["Superficie total", `${nf(construida)} m²`] as [string, string]] : []),
      ...(ficha.cubierta ? [["Superficie cubierta", `${nf(ficha.cubierta)} m²`] as [string, string]] : []),
      ...(ficha.lote
        ? [["Lote", `${nf(ficha.lote)} m²${ficha.loteMedidas ? ` · ${ficha.loteMedidas}` : ""}`] as [string, string]]
        : []),
      ...(ficha.dormitorios ? [["Dormitorios", String(ficha.dormitorios)] as [string, string]] : []),
      ...(ficha.banos ? [["Baños", String(ficha.banos)] as [string, string]] : []),
      ...(ficha.plantas ? [["Plantas", String(ficha.plantas)] as [string, string]] : []),
      ...(ficha.orientacion ? [["Orientación", ficha.orientacion] as [string, string]] : []),
      ...(ficha.piscina ? [["Pileta", ficha.piscina] as [string, string]] : []),
    ],
  }
}

export default async function HausingPage() {
  const properties = (
    await Promise.all(HAUSING_PROPERTY_IDS.map(id => getPropertyById(id).catch(() => null)))
  ).filter(Boolean) as TokkoProperty[]

  // Orden: jerarquía del barrio y, dentro del barrio, precio de mayor a menor.
  const ordenadas = properties
    .map(property => ({ property, ficha: fichaDe(property) }))
    .sort(
      (a, b) =>
        ordenBarrio(a.ficha.barrio) - ordenBarrio(b.ficha.barrio) ||
        (precioVentaUsd(b.property) ?? 0) - (precioVentaUsd(a.property) ?? 0),
    )
  const casas = ordenadas.map(r => casaDe(r.property, r.ficha))
  const n = casas.length

  const barrios = Array.from(
    new Map(ordenadas.filter(r => r.ficha.barrio).map(r => [r.ficha.barrio!.key, r.ficha.barrio!])).values(),
  )
  const construidas = ordenadas.map(r => r.ficha.construida).filter((x): x is number => !!x).map(Math.round)
  const precios = ordenadas.map(r => precioVentaUsd(r.property)).filter((x): x is number => !!x)
  const inmediatas = ordenadas.filter(r => r.ficha.estado?.tipo === "inmediata").length
  // La portada usa la 2ª foto de la primera casa (exterior con pileta): la 1ª ya es la de su tarjeta.
  const portada = ordenadas[0]?.ficha.fotos[1] ?? ordenadas[0]?.ficha.fotos[0] ?? null
  const fotoCierre = ordenadas[1]?.ficha.fotos[1] ?? portada

  const cifras: [string, string][] = [
    ["Casas en venta", String(n)],
    ...(construidas.length
      ? [["Superficie total", `${nf(Math.min(...construidas))} a ${nf(Math.max(...construidas))} m²`] as [string, string]]
      : []),
    ...(precios.length ? [["Desde", `USD ${nf(Math.min(...precios))}`] as [string, string]] : []),
    ...(inmediatas ? [["Entrega inmediata", String(inmediatas)] as [string, string]] : []),
  ]

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Casas Hausing en Funes",
    itemListElement: casas.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `https://siinmobiliaria.com/propiedades/${c.slug}`,
      name: c.titulo,
    })),
  }

  return (
    <div className="hsx">
      <BreadcrumbJsonLd
        items={[
          { name: "Inicio", url: "https://siinmobiliaria.com" },
          { name: "Hausing", url: "https://siinmobiliaria.com/hausing" },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd).replace(/</g, "\\u003c") }}
      />

      {/* Portada: foto a sangre (video en el celular), una frase y un botón */}
      <section className="portada">
        {portada && <Image src={portada} alt="Casa Hausing en Funes" fill priority sizes="100vw" className="fondo hidden sm:block" />}
        <video
          className="fondo sm:hidden"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/images/hausing/hero-poster.jpg"
          aria-hidden="true"
        >
          <source src="/videos/proyectos/hausing.webm" type="video/webm" />
          <source src="/videos/proyectos/hausing.mp4" type="video/mp4" />
        </video>
        <div className="velo" />
        <div className="wrap pcont">
          <div className="parriba sube">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hausing-logo.svg" alt="Hausing" className="plogo" width={120} height={30} />
            <span>Construye Hausing · Comercializa SI INMOBILIARIA</span>
          </div>
          <div className="pabajo">
            <p className="rotulo sube" style={{ "--d": "80ms" } as React.CSSProperties}>
              Funes
            </p>
            <h1 className="sube" style={{ "--d": "160ms" } as React.CSSProperties}>
              Casas <b>de autor.</b>
            </h1>
            <p className="plugar sube" style={{ "--d": "240ms" } as React.CSSProperties}>
              {n > 0
                ? `${PALABRAS[n] ?? n} ${n === 1 ? "casa" : "casas"} en ${lista(barrios.map(b => b.nombre))}. Elegí la tuya.`
                : "Casas Hausing en los mejores barrios de Funes."}
            </p>
            <a href="#casas" className="btn claro sube" style={{ "--d": "320ms" } as React.CSSProperties}>
              Ver las casas
            </a>
            {n > 0 && (
              <dl className="cifras sube" style={{ "--d": "420ms" } as React.CSSProperties}>
                {cifras.map(([label, valor]) => (
                  <div key={label}>
                    <dd>{valor}</dd>
                    <dt>{label}</dt>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </section>

      {/* La colección: un escenario que pasa de casa en casa */}
      <section id="casas">
        {n === 0 ? (
          <div className="wrap intro">
            <p className="b">
              Estamos actualizando las casas.{" "}
              <HausingWhatsLink mensaje="Hola, quiero información sobre las casas Hausing." className="guia">
                Escribinos
              </HausingWhatsLink>{" "}
              y te contamos qué hay disponible.
            </p>
          </div>
        ) : (
          <ElegiTuCasa casas={casas} />
        )}
      </section>

      {/* Lo que tienen todas, una sola vez */}
      <section className="estandar">
        <div className="wrap">
          <div className="cab aparece">
            <div>
              <p className="rotulo">En todas las casas</p>
              <h2>
                Esto <b>no cambia.</b>
              </h2>
            </div>
            <p className="b">Cambian el barrio, el lote y el diseño. Lo que sigue lo tienen todas.</p>
          </div>
          <ul className="aparece">
            {ESTANDAR_HAUSING.map((e, i) => (
              <li key={e.titulo}>
                <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                <b>{e.titulo}</b>
                <p>{e.detalle}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Los barrios, una sola vez cada uno */}
      {barrios.length > 0 && (
        <section className="losbarrios">
          <div className="wrap">
            <div className="aparece">
              <p className="rotulo">Datos relevados por SI INMOBILIARIA</p>
              <h2>
                Los <b>barrios.</b>
              </h2>
            </div>
            <div className="barrios">
              {barrios.map(b => (
                <Barrio key={b.key} barrio={b} casas={casas.filter(c => c.barrioKey === b.key).length} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Cierre: foto a sangre */}
      <section className="cierre">
        {fotoCierre && <Image src={fotoCierre} alt="" fill sizes="100vw" />}
        <div className="velo" />
        <div className="wrap c aparece">
          <p className="rotulo sin">Visita privada</p>
          <h2>
            Conocelas <b>en persona.</b>
          </h2>
          <p className="b">Coordinamos la visita en el horario que te quede cómodo.</p>
          <div className="bot">
            <HausingWhatsLink mensaje={MENSAJE_GENERAL} className="btn claro">
              Consultar
            </HausingWhatsLink>
            <a href={`tel:${TEL}`} className="btn vidrio">
              Llamar <span className="num">{TEL_LABEL}</span>
            </a>
          </div>
        </div>
        <div className="wrap firma">
          <span>Hausing construye · SI INMOBILIARIA comercializa</span>
          <Link href="/propiedades">Todas las propiedades</Link>
        </div>
      </section>

      <HausingWhatsLink mensaje={MENSAJE_GENERAL} className="fija">
        Consultar
      </HausingWhatsLink>
    </div>
  )
}

function Barrio({ barrio, casas }: { barrio: HausingBarrio; casas: number }) {
  const f = fichaBarrio(barrio)
  if (!f) return null
  const foto = f.fotos[0]
  return (
    <article className="barrio">
      <div className="barrio-foto">
        {foto ? (
          <Image src={foto} alt={`${barrio.nombre}, Funes`} fill sizes="(max-width:1023px) 100vw, 480px" />
        ) : (
          f.coordenadas && <Satelite lat={f.coordenadas.lat} lon={f.coordenadas.lon} />
        )}
        <div className="barrio-tit">
          <p className="rotulo">
            <span className="num">{casas}</span> {casas === 1 ? "casa" : "casas"} Hausing
          </p>
          <h3>{barrio.nombre}</h3>
          <p>{f.tier} · Funes</p>
        </div>
      </div>
      <div className="barrio-txt">
        {f.datos.length > 0 && (
          <dl>
            {f.datos.map(d => (
              <div key={d.label}>
                <dd className={d.valor.length + (d.unidad?.length ?? 0) > 8 ? "largo" : undefined}>
                  {d.valor}
                  {d.unidad && <small>{d.unidad}</small>}
                </dd>
                <dt>{d.label}</dt>
              </div>
            ))}
          </dl>
        )}
        {f.amenities.length > 0 && <p className="am">{f.amenities.join("  ·  ")}</p>}
        <Link href={barrio.href} className="guia">
          Guía completa del barrio
        </Link>
      </div>
    </article>
  )
}

// Vista satelital real del barrio (Esri World Imagery, la misma del mapa de
// /propiedades) para los barrios sin fotos propias. Mosaico de 5×5 tiles
// centrado en las coordenadas del tasador.
function Satelite({ lat, lon, z = 16 }: { lat: number; lon: number; z?: number }) {
  const n = 2 ** z
  const xt = ((lon + 180) / 360) * n
  const r = (lat * Math.PI) / 180
  const yt = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n
  const x0 = Math.floor(xt) - 2
  const y0 = Math.floor(yt) - 2
  const tiles: { x: number; y: number }[] = []
  for (let dy = 0; dy < 5; dy++) for (let dx = 0; dx < 5; dx++) tiles.push({ x: x0 + dx, y: y0 + dy })
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute grid grid-cols-5"
        style={{ width: 1280, left: `calc(50% - ${(xt - x0) * 256}px)`, top: `calc(50% - ${(yt - y0) * 256}px)` }}
      >
        {tiles.map(t => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${t.x}-${t.y}`}
            src={`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${t.y}/${t.x}`}
            alt=""
            width={256}
            height={256}
            loading="lazy"
            className="block h-[256px] w-[256px]"
          />
        ))}
      </div>
      <span className="absolute bottom-2 right-3 text-[9px] text-white/50">Imagen satelital: Esri</span>
    </div>
  )
}
