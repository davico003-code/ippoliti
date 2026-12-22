// Guirnalda con luces sobre las dos teles (imágenes de scripts/navidad). Las
// luces son tres imágenes que titilan por turnos: solo cambia la opacidad, que
// es lo único que el navegador viejo de la tele mueve sin trabarse. Mismas
// reglas que TvKioskClient: nada de inset, gap ni aspect-ratio.

const CAPAS = ['', '-luces-1', '-luces-2', '-luces-3']

export default function DecoracionNavidad({ vertical }: { vertical: boolean }) {
  const forma = vertical ? 'parada' : 'acostada'
  return (
    <div className="nav-deco" aria-hidden="true">
      {CAPAS.map((capa, i) => (
        <picture key={capa}>
          {/* /tv en una pantalla parada usa la guirnalda parada. */}
          {!vertical && <source media="(orientation: portrait)" srcSet={`/navidad/parada${capa}.webp`} />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/navidad/${forma}${capa}.webp`} alt="" className={i ? `nav-luz nav-luz-${i}` : undefined} />
        </picture>
      ))}
    </div>
  )
}

// Papá Noel cruza volando cada VUELO_S segundos (el vuelo dura el 28 %: ~11 s).
// Va DENTRO del marco de la foto, que recorta: nunca pasa por encima del precio
// ni de los datos. La guirnalda queda adelante.
const VUELO_S = 40

export function PapaNoel() {
  return (
    <div className="nav-trineo" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/navidad/papa-noel.webp" alt="" />
    </div>
  )
}

export const CSS_NAVIDAD = `
  .nav-trineo { position: absolute; top: 17vmin; left: 0; width: 66vmin; z-index: 3; pointer-events: none; will-change: transform;
    transform: translate3d(-70vmin, 9vmin, 0); animation: navVuela ${VUELO_S}s linear 3s infinite; }
  .nav-trineo img { display: block; width: 100%; height: auto; animation: navGalope 1.5s ease-in-out infinite alternate; }
  @keyframes navVuela { 0% { transform: translate3d(-70vmin, 9vmin, 0); } 28%, 100% { transform: translate3d(104vmin, -4vmin, 0); } }
  @keyframes navGalope { from { transform: translateY(-.9vmin) rotate(-1.2deg); } to { transform: translateY(.9vmin) rotate(1.2deg); } }
  .nav-deco { position: absolute; top: 0; right: 0; left: 0; z-index: 9; pointer-events: none; }
  .nav-deco img { position: absolute; top: 0; left: 0; width: 100%; height: auto; display: block; }
  .nav-luz { will-change: opacity; animation: navTitila 4.8s ease-in-out infinite; }
  .nav-luz-2 { animation-delay: -1.6s; }
  .nav-luz-3 { animation-delay: -3.2s; }
  @keyframes navTitila { 0%, 100% { opacity: 1; } 50% { opacity: .15; } }

  /* Parada: el saludo va en el aire que queda entre las miniaturas y el pie. */
  .nav-saludo { position: absolute; left: 50%; bottom: 14vmin; height: 8vmin; width: auto; transform: translateX(-50%); }
  /* El logo de los emprendimientos baja para que no lo tape la guirnalda. */
  .tv-navidad .tv-show-si { top: 35vmin; right: 9vmin; }
  .tv-navidad .tv-show-marco { display: none; }
  @media (orientation: landscape) {
    /* Acostada: el saludo va en el pie, en el lugar de la dirección de la web. */
    .tv-root:not(.tv-modo-vertical) .nav-saludo { left: auto; right: 5.93vmin; bottom: 6.3vmin; height: 2.9vmin; transform: none; }
    .tv-navidad:not(.tv-modo-vertical) .gal-pie span { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { .nav-luz { animation: none; } .nav-trineo { display: none; } }
`
