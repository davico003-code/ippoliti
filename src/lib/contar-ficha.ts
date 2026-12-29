// Lo que cada persona hace en la ficha y Hilo cuenta por propiedad y por día:
// la visita ('ficha') y si abrió el plano 3D ('plano3d'). Una vez por ficha,
// por navegador y por día: recargar o volver a abrirlo no suma.
export function contarEnHilo(propertyId: number, que: 'ficha' | 'plano3d') {
  try {
    if (navigator.webdriver) return
    // Día de Argentina (UTC-3): con el día UTC, la misma persona contaba dos
    // veces si miraba antes y después de las 21 h.
    const dia = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)
    const clave = `si:${que === 'ficha' ? 'vista' : que}:${propertyId}`
    if (localStorage.getItem(clave) === dia) return
    localStorage.setItem(clave, dia)
  } catch {
    // Sin localStorage (modo privado estricto) igual se cuenta.
  }
  fetch('/api/propiedades/vista', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: propertyId, que }),
    keepalive: true,
  }).catch(() => {})
}
