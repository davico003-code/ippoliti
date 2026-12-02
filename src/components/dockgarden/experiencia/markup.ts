// HTML de la experiencia de Dock Garden (lo dibuja el servidor; motor.js lo anima).
// Sale de la pagina de prueba aprobada por David (25-nov-2026): maqueta con las
// calles, pisos de la Torre 2, plano real de VERS y ficha por unidad. Generado
// con el script de port (ver memoria dockgarden-experiencia); no editar a mano
// el HTML sin volver a probar el motor.
// 1-dic-2026 (David: "armalo como en Galinda"): cada unidad se abre en una escena
// con tres vistas (Girar 360°, Amoblado, Plano) en vez de la lamina entera, y el
// plano se agranda con lupa. Las imagenes por unidad estan en public/images/dockgarden/x/p/.

export const DGX_PORTADA = `<header class="portada">
  <picture><source media="(max-width: 640px)" srcset="/images/dockgarden/x/render-frente-m.webp"><img src="/images/dockgarden/x/render-frente.webp" fetchpriority="high" decoding="async" alt="Dock Garden visto desde el aire: cuatro edificios bajos frente al arroyo y el golf de Aldea Fisherton"></picture><video id="dgxVid" muted playsinline loop preload="none" aria-hidden="true" tabindex="-1"></video>
  <div class="velo"></div>
  <div class="wrap pcont">
    <p class="pm">Dock Garden<small>Aldea Fisherton</small></p>
    <div>
      <h1>Vivir frente al verde,<br>con todo abajo.</h1>
      <p class="plugar">Departamentos y paseo comercial en Aldea Fisherton, Rosario.</p>
      <a class="btn pri" href="#explorar">Elegir mi departamento</a>
    </div>
  </div>
</header>`

export const DGX_EXPLORAR = `<section id="explorar"><div class="wrap">
  <p class="rotulo">Tu departamento</p>
  <h2>Elegí el piso y tocá tu unidad</h2>
  <p class="bajada">Hoy está en venta la Torre 2. Tocá un piso en la maqueta. Después elegí tu unidad: se abre amoblada y en 3D para girarla, con su plano, sus metros y el precio.</p>
  <div class="axo">
    <svg id="axo" viewBox="0 -300 3840 2700" role="group" aria-label="Maqueta de Dock Garden. Tocá un piso de la Torre 2 para ver sus departamentos.">
      <image href="/images/dockgarden/x/maqueta-a.webp" x="0" y="0" width="3840" height="2160"/>
      <defs><clipPath id="visT2"><polygon points="1984,780 2900,780 2900,1500 2200,1500 2200,1171 2060,1128 2060,1087 2015,1075 2015,975 1984,975"/></clipPath>
        <filter id="dgxSuave" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="7"/></filter>
        <mask id="dgxFoco" maskUnits="userSpaceOnUse" x="0" y="0" width="3840" height="2160"><rect width="3840" height="2160" fill="#fff"/><polygon filter="url(#dgxSuave)" fill="#000" points="1984,872 2030,838 2160,780 2330,762 2811,985 2854,1110 2854,1339 2673,1437 2200,1247 2200,1171 2060,1128 2060,1087 2015,1075 2015,975 1984,975"/></mask></defs>
      <rect class="apaga" width="3840" height="2160" mask="url(#dgxFoco)" aria-hidden="true"/>
      <g id="calles" aria-hidden="true">
        <text class="calle calle-somb" x="2180" y="600" text-anchor="middle" transform="rotate(16 2180 600)">LA REPÚBLICA</text>
        <text class="calle calle-osc" x="740" y="1755" text-anchor="middle" transform="rotate(31.6 740 1755)">JOSÉ INGENIEROS</text>
        <text class="calle calle-osc" x="3230" y="1530" text-anchor="middle" transform="rotate(-34.6 3230 1530)">SAYACU</text>
      </g>
      <g id="bandas" clip-path="url(#visT2)"></g>
      <g id="torresN" aria-hidden="true"></g>
      <g class="rot" id="rot" aria-hidden="true">
        <path d="M400 -105V700M1000 -105V470M1700 -105V985M2760 -105V1362M3560 -105V400M1300 2290V1490M1680 2290V1625M1990 2290V1760M2544 2290V1395"/>
        <text text-anchor="middle"><tspan x="400" y="-215">BOSQUE DE LOS</tspan><tspan x="400" y="-140">CONSTITUYENTES</tspan></text>
        <text x="1000" y="-140" text-anchor="middle">ARROYO</text>
        <text text-anchor="middle"><tspan x="1700" y="-215">DÚPLEX</tspan><tspan x="1700" y="-140">CON TERRAZA</tspan></text>
        <text text-anchor="middle"><tspan x="2760" y="-215">PASEO COMERCIAL</tspan><tspan x="2760" y="-140">EN PB</tspan></text>
        <text text-anchor="middle"><tspan x="3560" y="-215">ROSARIO</tspan><tspan x="3560" y="-140">GOLF CLUB</tspan></text>
        <text x="1274" y="2350" text-anchor="end">PARQUE</text>
        <text x="1654" y="2350" text-anchor="end">SUM</text>
        <text x="2016" y="2350">PILETA</text>
        <text x="2570" y="2350">COCHERAS</text>
      </g>
    </svg>
    <p class="axo-et" id="axoEt" aria-live="polite">Tocá un piso para ver sus departamentos</p>
  </div>

  <div class="pisos" id="pisos" role="group" aria-label="Pisos de la Torre 2"></div>

  <div class="cartel" id="cartel" hidden>
    <figure class="cartel-foto" id="cFoto" hidden><img src="/images/dockgarden/x/paseo-comercial.webp" alt="Frente del paseo comercial de Dock Garden sobre la calle, con los locales en planta baja" width="1480" height="500" decoding="async"><figcaption>Imagen del proyecto de VERS</figcaption></figure>
    <strong id="cTit"></strong><span id="cTxt"></span>
    <a class="btn wa" id="cWa" target="_blank" rel="noopener">Consultar</a>
  </div>

  <div id="zonaPlanta" hidden>
    <div class="planta-caja">
      <div class="planta-cab"><span id="pTit"></span>
        <span class="leyenda"><span class="norte"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><path d="M12 3.5l3.6 9.5H8.4z"/><path class="sur" d="M12 20.5l3.6-7.5H8.4z"/></svg>Norte arriba</span><span><i style="background:#dcebe2;border:2px solid var(--verde)"></i>En venta</span><span><i style="background:#eceeed;border:2px solid #aab3ae"></i>Vendida</span></span></div>
      <div class="planta-scroll"><div class="planta">
        <svg id="planta" viewBox="30 120 3380 1120" role="group" aria-label="Plano del piso. Tocá una unidad.">
          <image id="plImg" href="/images/dockgarden/x/torre2-piso-1.webp" x="0" y="0" width="3780" height="1400"/>
          <g id="plU"></g>
        </svg>
      </div></div>
    </div>
    <p class="nota">Planta de VERS Arquitectos. En verde, las unidades en venta: tocá una acá o elegila en la lista.</p>
    <div class="selector" id="chips" role="group" aria-label="Unidades de este piso"></div>

    <div class="unidad" id="unidad">
      <div>
        <div class="escena" id="escena">
          <img id="imgU" src="/images/dockgarden/x/p/top-a.webp" alt="" loading="lazy" decoding="async">
          <canvas id="lienzo3d" hidden role="img" aria-label="Modelo 3D de la unidad. Deslizá hacia los costados para girarlo."></canvas>
          <div class="zoom" id="zoom3d" hidden><button type="button" id="zMas" aria-label="Acercar">+</button><button type="button" id="zMen" aria-label="Alejar">−</button><button type="button" id="zTop">Desde arriba</button></div>
          <div class="arriba">
            <div class="vista" role="group" aria-label="Tipo de vista">
              <button type="button" id="v360" aria-pressed="false">Girar 360°</button>
              <button type="button" id="v3d" aria-pressed="true">Amoblado</button>
              <button type="button" id="v2d" aria-pressed="false">Plano</button>
            </div>
            <div class="vista niveles" id="niveles" role="group" aria-label="Nivel del dúplex" hidden>
              <button type="button" id="nv0" aria-pressed="true">Piso 4</button>
              <button type="button" id="nv1" aria-pressed="false">Piso 5 · Terraza</button>
            </div>
          </div>
          <span class="ilus" id="ilus"></span>
          <button type="button" class="agrandar" id="agrandar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>Ver plano en grande</button>
        </div>
        <p class="nota ilus-abajo" id="ilusAbajo"></p>
      </div>
      <div class="ficha" aria-live="polite">
        <h3 id="uNom"></h3>
        <p class="tipo" id="uTipo"></p>
        <p class="precio" id="uPrecio"></p>
        <dl class="datos" id="uDatos"></dl>
        <a class="btn wa" id="uWa" target="_blank" rel="noopener">Consultar</a>
        <a class="btn sec" id="uFicha" target="_blank" rel="noopener">Ver la ficha completa</a>
      </div>
    </div>
  </div>
</div></section>`

export const DGX_ABAJO = `<section class="adentro" id="adentro"><div class="wrap">
  <p class="rotulo">Adentro</p>
  <h2>Así se vive cada tipología</h2>
  <p class="bajada">Imágenes del proyecto de VERS. Los recorridos 360° se abren en otra pestaña.</p>
  <div class="tabs" id="tabs" role="group" aria-label="Tipología"></div>
  <div class="galeria">
    <div class="grande"><img id="gImg" src="/images/dockgarden/x/1d-living-900.webp" alt=""></div>
    <div class="miniaturas" id="gMini"></div>
  </div>
  <div class="vueltas" id="gTours"></div>
</div></section>

<section><div class="wrap">
  <p class="rotulo">Terminaciones</p>
  <h2>Lo que viene con cada departamento</h2>
  <div class="term">
    <div><h3>Aberturas</h3><ul><li>Aluar A40 con doble vidriado hermético: aíslan del frío, el calor y el ruido</li></ul></div>
    <div><h3>Cocina</h3><ul><li>Mesadas de cuarzo</li><li>Muebles en melamina símil roble</li><li>Horno eléctrico y anafe vitrocerámico TST</li><li>Pileta Johnson Luxor</li></ul></div>
    <div><h3>Baños</h3><ul><li>Porcelanato Ilva</li><li>Vanitorys en paraíso macizo</li><li>Griferías Peirano y sanitarios Ferrum Bari</li><li>Bachas Piazza</li></ul></div>
    <div><h3>Climatización</h3><ul><li>Preinstalación para aire acondicionado multisplit y calefacción por radiadores</li></ul></div>
    <div><h3>Pisos y puertas</h3><ul><li>Piso símil madera Vision en estar y dormitorios</li><li>Porcelanato en baños y balcones</li><li>Puertas en melamina símil roble Faplac</li></ul></div>
    <div><h3>Exterior propio</h3><ul><li>Todas las unidades tienen balcón, terraza o patio privado</li></ul></div>
  </div>
</div></section>

<section class="adentro"><div class="wrap">
  <p class="rotulo">La obra</p>
  <h2>Así está hoy</h2>
  <p class="bajada">Fotos de septiembre de 2026. Desde adentro ya se ve el verde del golf y el arroyo.</p>
  <div class="obra-g">
    <figure><img src="/images/dockgarden/x/obra-01.webp" alt="Vista aérea de la obra junto al golf" loading="lazy"></figure>
    <figure><img src="/images/dockgarden/x/obra-03.webp" alt="Interior en obra con ventanales al verde" loading="lazy"></figure>
    <figure><img src="/images/dockgarden/x/obra-06.webp" alt="Interior en obra con vista al campo" loading="lazy"></figure>
    <figure><img src="/images/dockgarden/x/obra-07.webp" alt="Interior en obra con vista a los árboles" loading="lazy"></figure>
    <figure><img src="/images/dockgarden/x/obra-02.webp" alt="La obra vista desde arriba" loading="lazy"></figure>
  </div>
</div></section>

<section><div class="wrap">
  <p class="rotulo">Quién lo hace</p>
  <h2>VERS Arquitectos ya construyó seis en la Aldea</h2>
  <p class="bajada">Se pueden ir a ver: todas están a pocas cuadras.</p>
  <div class="vers">
    <figure><img src="/images/dockgarden/x/aldea-dock.webp" alt="Aldea Dock" loading="lazy"><figcaption>Aldea Dock<span>2010</span></figcaption></figure>
    <figure><img src="/images/dockgarden/x/dock-haus.webp" alt="Dock Haus" loading="lazy"><figcaption>Dock Haus<span>2015</span></figcaption></figure>
    <figure><img src="/images/dockgarden/x/dock-point.webp" alt="Dock Point" loading="lazy"><figcaption>Dock Point<span>2016</span></figcaption></figure>
    <figure><img src="/images/dockgarden/x/dock-trade.webp" alt="Dock Trade" loading="lazy"><figcaption>Dock Trade<span>2020</span></figcaption></figure>
    <figure><img src="/images/dockgarden/x/fisherton-dock.webp" alt="Fisherton Dock" loading="lazy"><figcaption>Fisherton Dock<span>2023</span></figcaption></figure>
    <figure><img src="/images/dockgarden/x/vivre-dock.webp" alt="Vivre Dock" loading="lazy"><figcaption>Vivre Dock<span>2023</span></figcaption></figure>
  </div>
</div></section>

<section class="cierre" id="cierre"><div class="wrap cierre-g">
  <img src="/images/dockgarden/x/render-amenities.webp" alt="Dock Garden con su parque y pileta" loading="lazy">
  <div>
    <p class="rotulo" style="color:#9fd1b4">Dock Garden</p>
    <h2>Vení a conocerlo</h2>
    <p class="bajada">Te mostramos la obra y las unidades que quedan. Oficina de ventas: Hipólito Yrigoyen 2643, Funes.</p>
    <a class="btn wa" id="cierreWa" target="_blank" rel="noopener">Consultar</a>
  </div>
</div></section>
<a class="fija" id="fija" target="_blank" rel="noopener">Consultar</a>
<div class="lupa" id="lupa" role="dialog" aria-modal="true" aria-label="Plano en grande" hidden>
  <img id="lupaImg" alt="" draggable="false">
  <div class="lupa-arriba"><strong id="lupaTit"></strong><button type="button" id="lupaX" aria-label="Cerrar">✕</button></div>
  <div class="lupa-abajo"><button type="button" id="lupaMen" aria-label="Alejar">−</button><button type="button" id="lupaMas" aria-label="Acercar">+</button><span id="lupaAyuda">Pellizcá o hacé doble toque para acercar</span></div>
</div>`

