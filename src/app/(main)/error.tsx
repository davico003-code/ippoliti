'use client'

import { startTransition, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { trackEvent } from '@/lib/analytics'

// Cuando algo falla, la página se hace cargo (no "Ocurrió un error
// inesperado") y da tres salidas: reintentar, una persona por WhatsApp (en el
// listado, las tasaciones y las landings el botón flotante no aparece) o el
// inicio.

const R = "var(--font-raleway, 'Raleway'), system-ui, sans-serif"

const boton = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 48,
  padding: '0 26px',
  borderRadius: 999,
  fontFamily: R,
  fontWeight: 700,
  fontSize: 15,
  textDecoration: 'none',
  cursor: 'pointer',
} as const

// La primera vez que una página falla, se vuelve a pedir entera sin mostrar el
// cartel. Cubre el caso más común: la pestaña quedó abierta mientras se
// publicaba una versión nueva de la web y lo que tiene cargado ya no coincide.
// Una sola vez por página y por minuto: si vuelve a fallar, ahí sí el cartel.
const CLAVE_RECARGA = 'si.error.recarga'
const ESPERA_MS = 60_000

function puedeRecargarSola(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const previo = JSON.parse(sessionStorage.getItem(CLAVE_RECARGA) ?? 'null') as { ruta: string; t: number } | null
    if (previo && previo.ruta === window.location.pathname && Date.now() - previo.t < ESPERA_MS) return false
    return true
  } catch {
    return false
  }
}

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [recargando, setRecargando] = useState(puedeRecargarSola)
  const avisado = useRef(false)

  useEffect(() => {
    // Para saber qué falló y dónde la próxima vez (antes no quedaba registro).
    if (!avisado.current) {
      avisado.current = true
      trackEvent('error_pagina', {
        motivo: (error.message || 'sin mensaje').slice(0, 90),
        recarga_sola: recargando,
      })
    }
    let espera: ReturnType<typeof setTimeout> | undefined
    if (recargando) {
      try {
        sessionStorage.setItem(CLAVE_RECARGA, JSON.stringify({ ruta: window.location.pathname, t: Date.now() }))
        // Un instante para que el aviso alcance a salir antes de recargar.
        espera = setTimeout(() => window.location.reload(), 300)
      } catch {
        // No se pudo anotar el intento: sin eso no se recarga (podría quedar en
        // un ciclo), se muestra el cartel.
        setRecargando(false)
      }
    }
    // Log detallado en dev para no quedar ciegos ante crashes data-dependent.
    console.error('[error-boundary] message:', error.message)
    console.error('[error-boundary] digest:', error.digest)
    console.error('[error-boundary] stack:', error.stack)
    return () => clearTimeout(espera)
  }, [error, recargando])

  // Armado en el render (no después de un await): el link ya está listo al tocar.
  const whatsapp = `https://wa.me/5493413340916?text=${encodeURIComponent(
    `¡Hola! Quise entrar a siinmobiliaria.com${pathname ?? ''} y no me cargó.`,
  )}`

  // Si el error vino del server, reset() solo vuelve a mostrar lo mismo: hay
  // que pedir la página de nuevo (refresh) y recién ahí limpiar el error.
  function reintentar() {
    startTransition(() => {
      router.refresh()
      reset()
    })
  }

  // Mientras se vuelve a pedir la página no se muestra el cartel.
  if (recargando) return <div style={{ minHeight: '60vh' }} aria-busy="true" />

  return (
    <div
      style={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 24px calc(48px + env(safe-area-inset-bottom, 0px))',
        textAlign: 'center',
        color: 'var(--foreground)',
      }}
    >
      <title>Se nos trabó esta página | SI INMOBILIARIA</title>
      <h1
        style={{
          fontFamily: R,
          fontWeight: 800,
          fontSize: 'clamp(26px, 6.5vw, 32px)',
          lineHeight: 1.15,
          letterSpacing: '-0.02em',
          color: 'var(--foreground)',
          margin: '0 0 12px',
        }}
      >
        Se nos trabó esta página
      </h1>
      <p
        style={{
          fontFamily: R,
          fontWeight: 500,
          fontSize: 16,
          lineHeight: 1.6,
          color: 'var(--theme-muted, #6e6e73)',
          maxWidth: 380,
          margin: '0 0 28px',
        }}
      >
        Probá de nuevo en un momento. Si sigue igual, escribinos y te ayudamos.
      </p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={reintentar}
          className="si-tap"
          style={{ ...boton, background: '#1A5C38', color: '#fff', border: 'none' }}
        >
          Reintentar
        </button>
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="si-tap"
          style={{ ...boton, background: 'transparent', color: 'var(--brand)', border: '1px solid var(--line)' }}
        >
          Escribinos por WhatsApp
        </a>
      </div>
      <Link
        href="/"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          minHeight: 44,
          marginTop: 16,
          padding: '0 12px',
          fontFamily: R,
          fontWeight: 600,
          fontSize: 14,
          color: 'var(--theme-muted, #6e6e73)',
          textDecoration: 'underline',
          textUnderlineOffset: 3,
        }}
      >
        Ir al inicio
      </Link>
    </div>
  )
}
