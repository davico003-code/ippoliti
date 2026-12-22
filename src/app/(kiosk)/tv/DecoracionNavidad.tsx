// Guirnalda con luces en las esquinas de arriba de las dos teles (imágenes de scripts/navidad). Las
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

export const CSS_NAVIDAD = `
  .nav-deco { position: absolute; top: 0; right: 0; left: 0; z-index: 9; pointer-events: none; }
  .nav-deco img { position: absolute; top: 0; left: 0; width: 100%; height: auto; display: block; }
  .nav-luz { will-change: opacity; animation: navTitila 4.8s ease-in-out infinite; }
  .nav-luz-2 { animation-delay: -1.6s; }
  .nav-luz-3 { animation-delay: -3.2s; }
  @keyframes navTitila { 0%, 100% { opacity: 1; } 50% { opacity: .15; } }

  /* Un barrio de nombre largo no llega a la ramita de la derecha. */
  @media (orientation: landscape) { .tv-navidad:not(.tv-modo-vertical) .gal-lugar { margin-right: 2.6vmin; } }

  /* El logo de los emprendimientos baja para que no lo tape la guirnalda. */
  .tv-navidad .tv-show-si { top: 24vmin; right: 9vmin; }
  .tv-navidad .tv-show-marco { display: none; }
  @media (prefers-reduced-motion: reduce) { .nav-luz { animation: none; } }
`
