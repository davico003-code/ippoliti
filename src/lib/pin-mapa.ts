// Pin verde de los mapas (ficha de la propiedad y tasaciones).
//
// 29-dic-2026: el anterior dibujaba el contorno justo hasta el borde de su
// cuadro y salía cortado (chato arriba, a los costados y en la punta). Este deja
// margen alrededor. La sombra es parte del dibujo: con filter:drop-shadow Safari
// pinta el pin aparte, como una foto, y se veía borroneado.
import L from 'leaflet'

export const SVG_PIN = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="54" viewBox="0 0 40 54" style="display:block" aria-hidden="true">
  <defs><radialGradient id="si-pin-sombra"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="20" cy="48" rx="11" ry="4.5" fill="url(#si-pin-sombra)"/>
  <path d="M20 4C11.2 4 4 11.1 4 19.9 4 31 20 48 20 48S36 31 36 19.9C36 11.1 28.8 4 20 4Z" fill="#1A5C38" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>
  <circle cx="20" cy="20" r="6" fill="#fff"/>
</svg>`

/** La punta del pin (20, 48) es el lugar exacto de la propiedad. */
export function crearPin() {
  return L.divIcon({ className: '', html: SVG_PIN, iconSize: [40, 54], iconAnchor: [20, 48] })
}
