// Safari de Mac dibuja mal los mapas: Leaflet pone cada cuadrito del mapa en su
// propia capa gráfica (translate3d) y Safari a veces las pinta por encima del pin
// y de los botones + y −, según el momento en que carga la ficha (David, 29-dic-2026).
//
// Con ie3d Leaflet ubica todo con translate() común: el mapa claro queda sin capas
// sueltas y se dibuja en una sola pasada, en orden. Las animaciones siguen. Es el
// único uso que Leaflet 1.9 le da a ese valor (DomUtil.setTransform).
//
// Solo Mac: en iPhone y iPad las capas hacen falta para que mover el mapa sea fluido.
import L from 'leaflet'

if (L.Browser.safari && !L.Browser.mobile) {
  ;(L.Browser as { ie3d: boolean }).ie3d = true
  // globals.css saca con esto las capas de más de los mapas sin lienzo WebGL.
  document.documentElement.setAttribute('data-mapa-plano', '')
}
