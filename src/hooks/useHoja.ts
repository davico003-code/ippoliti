import { useEffect, type RefObject } from 'react'

// Lo que toda hoja que sube desde abajo necesita (mismo comportamiento que
// "Pedir visita" en MobileStickyBar): la ficha de atrás no se mueve, Escape
// cierra solo la hoja, el foco no se escapa y, en iPhone, el teclado no la tapa.

const ENFOCABLES = 'a[href],button:not([disabled]),input:not([tabindex="-1"]),select,textarea,[tabindex="0"]'

export function useHoja(ref: RefObject<HTMLElement>, onClose: () => void): void {
  useEffect(() => {
    const hoja = ref.current
    if (!hoja) return
    const scrollY = window.scrollY
    const body = document.body
    const claves = ['position', 'top', 'left', 'right', 'width', 'overflow'] as const
    const antes = claves.map((k) => body.style[k])
    // position:fixed es el único bloqueo real del fondo en iOS.
    Object.assign(body.style, { position: 'fixed', top: `-${scrollY}px`, left: '0', right: '0', width: '100%', overflow: 'hidden' })
    hoja.focus({ preventScroll: true })

    // En captura y cortando ahí: en la compu la ficha es un panel que también
    // escucha Escape y se cerraría con la hoja.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        onClose()
        return
      }
      if (e.key !== 'Tab') return
      const lista = Array.from(hoja.querySelectorAll<HTMLElement>(ENFOCABLES)).filter((x) => x.offsetParent !== null)
      if (!lista.length) return
      const primero = lista[0]
      const ultimo = lista[lista.length - 1]
      const actual = document.activeElement
      if (e.shiftKey && (actual === primero || actual === hoja)) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && (actual === ultimo || !hoja.contains(actual))) {
        e.preventDefault()
        primero.focus()
      }
    }
    window.addEventListener('keydown', onKey, true)

    // iOS no achica el viewport al abrir el teclado: la hoja se apoya arriba de él.
    const vv = window.visualViewport
    const ajustar = () => {
      if (!vv) return
      const tapado = window.innerHeight - vv.height - vv.offsetTop
      hoja.style.marginBottom = tapado > 40 ? `${tapado}px` : ''
      hoja.style.maxHeight = tapado > 40 ? `${Math.round(vv.height - 8)}px` : ''
    }
    vv?.addEventListener('resize', ajustar)
    vv?.addEventListener('scroll', ajustar)

    return () => {
      window.removeEventListener('keydown', onKey, true)
      vv?.removeEventListener('resize', ajustar)
      vv?.removeEventListener('scroll', ajustar)
      claves.forEach((k, i) => {
        body.style[k] = antes[i]
      })
      // Sin el scroll suave del html: si no, la ficha "viaja" desde arriba.
      const html = document.documentElement
      const comportamiento = html.style.scrollBehavior
      html.style.scrollBehavior = 'auto'
      window.scrollTo(0, scrollY)
      html.style.scrollBehavior = comportamiento
    }
  }, [ref, onClose])
}
