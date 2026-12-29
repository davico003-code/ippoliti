/* Juego de muebles 3D para el visor de casas (three.js r128). Sin archivos externos: todo se dibuja por código, en metros.
   Uso: var k=KitMuebles(renderizador); k.pon('cama',x,z,giro,{w:1.6}); ...; k.arma(grupo) -> materiales.
   Cada mueble se dibuja con el centro en (0,0,0) y el FRENTE hacia +z. giro en grados: 0 mira hacia abajo del plano, 90 a la derecha, 180 hacia arriba, -90 a la izquierda. */
(function(G){
'use strict';
var T=G.THREE,PI=Math.PI,sem=7;
function az(){sem=(sem*16807)%2147483647;return sem/2147483647}
function lienzo(w,h,f){var c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);var t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;t.anisotropy=4;return t}
function veta(base,osc,cl){return lienzo(512,256,function(x,w,h){
  x.fillStyle=base;x.fillRect(0,0,w,h);
  for(var i=0;i<230;i++){var y=az()*h,a=az()*6.28,am=1+az()*3,f=1+Math.floor(az()*2);x.strokeStyle=az()<.6?osc:cl;x.globalAlpha=.05+az()*.17;x.lineWidth=.6+az()*2.2;
    for(var d=-h;d<=h;d+=h){x.beginPath();for(var u=0;u<=w;u+=16){var v=y+d+Math.sin(u/w*6.2832*f+a)*am;u?x.lineTo(u,v):x.moveTo(u,v)}x.stroke()}}
  x.globalAlpha=1})}
function grano(base,puntos,n,r){return lienzo(256,256,function(x,w,h){x.fillStyle=base;x.fillRect(0,0,w,h);for(var i=0;i<n;i++){x.fillStyle=puntos[Math.floor(az()*puntos.length)];x.globalAlpha=.15+az()*.55;var s=r*(.4+az());x.fillRect(az()*w,az()*h,s,s)}x.globalAlpha=1})}
function trama(base,osc,p){return lienzo(128,128,function(x,w,h){x.fillStyle=base;x.fillRect(0,0,w,h);x.fillStyle=osc;for(var j=0;j<h;j+=p)for(var i=0;i<w;i+=p){x.globalAlpha=(((i+j)/p)%2?.22:.06)+az()*.13;x.fillRect(i,j,p,p)}x.globalAlpha=1})}
/* agua de pileta: red de reflejos (bordes de celdas) que se repite sin cortes */
function reflejos(){return lienzo(256,256,function(x){var P=[],i,j,k,d=x.createImageData(256,256);for(i=0;i<34;i++)P.push([az()*256,az()*256]);
  for(j=0;j<256;j++)for(i=0;i<256;i++){var a=1e9,b=1e9,u=i+7*Math.sin(j*.0982),v=j+7*Math.sin(i*.0982);for(k=0;k<34;k++){var p=Math.abs(u-P[k][0])%256,q=Math.abs(v-P[k][1])%256;if(p>128)p=256-p;if(q>128)q=256-q;var s=Math.sqrt(p*p+q*q);if(s<a){b=a;a=s}else if(s<b)b=s}
    var l=(Math.exp(-(b-a)*.3)*.34+Math.exp(-(b-a)*.09)*.16),o=(j*256+i)*4;d.data[o]=46+l*150;d.data[o+1]=164+l*78;d.data[o+2]=172+l*74;d.data[o+3]=255}x.putImageData(d,0,0)})}
function difusa(){return lienzo(64,64,function(x){var d=x.createImageData(64,64);for(var j=0;j<64;j++)for(var i=0;i<64;i++){var u=Math.min(i,63-i)/16,v=Math.min(j,63-j)/16;u=Math.min(1,u);v=Math.min(1,v);u=u*u*(3-2*u);v=v*v*(3-2*v);d.data[(j*64+i)*4+3]=255*u*v}x.putImageData(d,0,0)})}

G.KitMuebles=function(R){
  /* ambiente para los reflejos de losa, acero y granito */
  var es=new T.Scene();es.background=new T.Color(0x9aa3a6);
  [[0,6,0,9,.2,9,0xffffff,2.4],[-6,2,0,.2,4,7,0xffffff,1.5],[6,2,2,.2,3,4,0xfff1dd,1.3],[0,-3,0,12,.2,12,0x6f6a63,1]].forEach(function(q){var m=new T.Mesh(new T.BoxGeometry(q[3],q[4],q[5]),new T.MeshBasicMaterial({color:new T.Color(q[6]).multiplyScalar(q[7])}));m.position.set(q[0],q[1],q[2]);es.add(m)});
  var pm=new T.PMREMGenerator(R),env=pm.fromScene(es,.04).texture;pm.dispose();
  function mat(c,ro,o){o=o||{};var p={color:c,roughness:ro,metalness:o.me||0,vertexColors:true};if(o.t)p.map=o.t;if(o.e){p.envMap=env;p.envMapIntensity=o.e}if(o.dos)p.side=T.DoubleSide;if(o.op){p.transparent=true;p.opacity=o.op;p.depthWrite=false}if(o.v)p.color=new T.Color(c).convertSRGBToLinear();var m=new T.MeshStandardMaterial(p);m.userData={u:o.u||0,op:o.op||0,sin:!!o.op};return m}
  var X={ /* u = metros que cubre la textura (ancho,alto) */
    roble:mat(0xffffff,.62,{t:veta('#c9a273','#8a5f35','#e6c79c'),u:[1.5,.75]}),
    nogal:mat(0xffffff,.55,{t:veta('#8a5b39','#4a2a16','#b98457'),u:[1.5,.75]}),
    granito:mat(0xffffff,.24,{t:grano('#1d1f21',['#43474b','#0c0d0e','#6d7378','#2b2e31'],2600,2),u:[.7,.7],e:.55}),
    ladrillo:mat(0xffffff,.92,{t:lienzo(256,256,function(x){x.fillStyle='#cdbb9f';x.fillRect(0,0,256,256);for(var j=0;j<4;j++)for(var i=-1;i<4;i++){var v=az();x.fillStyle='rgb('+(192+v*26|0)+','+(150+v*24|0)+','+(108+v*22|0)+')';x.fillRect(i*64+(j%2?32:0)+2,j*64+2,60,60)}}),u:[.48,.48]}),
    ladrillor:mat(0xffffff,.92,{t:lienzo(256,256,function(x){x.fillStyle='#c4a896';x.fillRect(0,0,256,256);for(var j=0;j<4;j++)for(var i=-1;i<4;i++){var v=az();x.fillStyle='rgb('+(158+v*30|0)+','+(84+v*24|0)+','+(62+v*20|0)+')';x.fillRect(i*64+(j%2?32:0)+2,j*64+2,60,60)}}),u:[.48,.48]}),
    lino:mat(0xf1ebe0,.96,{t:trama('#ffffff','#9b917f',4),u:[.3,.3]}),
    gris:mat(0xa9a8a5,.97,{t:trama('#ffffff','#55524d',4),u:[.3,.3]}),
    salvia:mat(0x8a9384,.97,{t:trama('#ffffff','#3c4238',4),u:[.26,.26]}),
    boucle:mat(0xeee7da,1,{t:grano('#ffffff',['#e2dacb','#ffffff','#efe9de'],2200,4),u:[.3,.3]}),
    alfombra:mat(0xd8ccb8,1,{t:trama('#ffffff','#8d7c5e',4),u:[.42,.42]}),
    mimbre:mat(0xc79e69,.9,{t:trama('#ffffff','#5a3a18',8),u:[.16,.16]}),
    blanco:mat(0xfaf9f6,.8),pared:mat(0xf4f1ea,.9),losa:mat(0xe9e8e4,.2,{e:.2}),beige:mat(0xd2c6b5,.6),grafito:mat(0x36393c,.6,{e:.06}),
    negro:mat(0x141517,.6,{e:.05}),fierro:mat(0x141517,.6,{e:.05}),vidrion:mat(0x050607,.12,{e:.22}),pintura:mat(0x23272c,.28,{me:.35,e:.75}),faro:mat(0xf3f6f8,.15,{e:.5}),rojo:mat(0x9e1b1b,.25,{e:.4}),acero:mat(0xc9cdd0,.3,{me:.85,e:1.05}),oro:mat(0xb58a4b,.35,{me:.7,e:.8}),
    ceramica:mat(0xe9e2d6,.5,{e:.2}),barro:mat(0xd9cfc0,.85),tierra:mat(0x3a2b20,1),
    caoba:mat(0xffffff,.5,{t:veta('#5e3220','#2c140b','#8a5336'),u:[1.5,.75]}),pino:mat(0xffffff,.65,{t:veta('#dcb886','#a97c4b','#f1d9b2'),u:[1.5,.75]}),
    marmol:mat(0xffffff,.3,{t:grano('#eceae6',['#d3d0ca','#ffffff','#c2beb7'],900,3),u:[.9,.9],e:.25}),gres:mat(0xffffff,.45,{t:grano('#a9a7a3',['#8b8985','#c4c2be','#75736f'],2600,2),u:[.7,.7],e:.2}),
    rojot:mat(0xb04a42,.95,{v:1,t:trama('#ffffff','#5a1512',4),u:[.26,.26]}),azul:mat(0x6a87a6,.95,{v:1,t:trama('#ffffff','#1f2c3a',4),u:[.26,.26]}),oscuro:mat(0x8a8d91,.96,{v:1,t:trama('#ffffff','#222428',4),u:[.3,.3]}),arena:mat(0xcbb898,.96,{v:1,t:trama('#ffffff','#7a6748',4),u:[.3,.3]}),cuero:mat(0xa5673f,.55,{v:1,e:.12}),bordo:mat(0x8f3a3f,.5,{v:1,e:.12}),
    verde:mat(0x8fa585,.6,{v:1,e:.1}),blancop:mat(0xf5f3ef,.45,{e:.12}),plata:mat(0xb9bec3,.28,{me:.35,e:.75}),perla:mat(0xeef0f0,.25,{me:.2,e:.6}),lona:mat(0xf4efe4,.95,{dos:1}),fuego:mat(0xd9822b,.8),
    cesped:mat(0x5c8a35,.95,{dos:1,v:1}),violeta:mat(0x9a86cf,.8,{dos:1,v:1}),aguac:mat(0xa9d3d6,.12,{e:.25,v:1}),agua:mat(0xffffff,.32,{t:reflejos(),u:[1.35,1.35]}),
    hoja:mat(0x6f9a45,.8,{dos:1,v:1}),oliva:mat(0x9db083,.85,{dos:1,v:1}),flor:mat(0xfffdf6,.8,{dos:1}),fruta:mat(0x9bb04a,.5),libro:mat(0xb9b2a6,.8),
    vidrio:mat(0xbfe0e4,.06,{e:.9,op:.26})
  };
  var som=new T.MeshBasicMaterial({map:difusa(),color:0x000000,transparent:true,opacity:.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});som.userData={op:.42,sin:true};
  X.sombra=som;

  var bol={},M=new T.Matrix4(),pila=[];
  function entra(x,y,z,g){pila.push(M.clone());M.multiply(new T.Matrix4().makeTranslation(x,y,z)).multiply(new T.Matrix4().makeRotationY((g||0)*PI/180))}
  function sale(){M=pila.pop()}
  var A=new T.Vector3(),N=new T.Vector3(),NM=new T.Matrix3();
  /* junta todo lo de un mismo material en una sola malla: el celular dibuja 25 cosas y no 600 */
  var cambio={},casa={};
  function mete(n,g,x,y,z,rx,ry,rz,o){
    o=o||{};n=cambio[n]||casa[n]||n;if(!X[n])throw new Error('material desconocido: '+n);var u=X[n].userData.u;if(u&&g.index&&!g.userData.propio)g=g.toNonIndexed();
    var L=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx||0,ry||0,rz||0,'YXZ'));L.setPosition(x||0,y||0,z||0);L.premultiply(M);NM.getNormalMatrix(L);
    var b=bol[n]||(bol[n]={p:[],n:[],c:[],t:[],i:[]}),p=g.attributes.position,no=g.attributes.normal,uv=g.attributes.uv,b0=b.p.length/3,c=o.c||1,i;
    var ej=o.v===undefined?-1:o.v;
    if(u&&ej<0){g.computeBoundingBox();var s=g.boundingBox.getSize(A);ej=s.x>=s.y&&s.x>=s.z?0:s.z>=s.y?2:1}
    var du=u?az():0,dv=u?az():0,q=[0,0,0];
    for(i=0;i<p.count;i++){
      A.fromBufferAttribute(p,i);N.fromBufferAttribute(no,i);
      if(u&&!g.userData.propio){ /* textura en metros, según la cara; la veta corre a lo largo de la pieza */
        if(i%3===0){q=[0,0,0];for(var k=0;k<3;k++){q[0]+=Math.abs(no.getX(i+k));q[1]+=Math.abs(no.getY(i+k));q[2]+=Math.abs(no.getZ(i+k))}}
        var cara=q[1]>=q[0]&&q[1]>=q[2]?1:q[0]>=q[2]?0:2,e1=cara===0?2:0,e2=cara===1?2:1,v3=[A.x,A.y,A.z];if(e2===ej){var tt=e1;e1=e2;e2=tt}
        b.t.push(v3[e1]/u[0]+du,v3[e2]/u[1]+dv);
      }else b.t.push(uv?uv.getX(i):0,uv?uv.getY(i):0);
      A.applyMatrix4(L);N.applyMatrix3(NM).normalize();b.p.push(A.x,A.y,A.z);b.n.push(N.x,N.y,N.z);
      var f=o.l?1:(.8+.2*Math.min(1,Math.max(0,A.y)/.4))*(N.y<-.35?.62:1);f*=c;b.c.push(f,f,f);
    }
    if(g.index)for(i=0;i<g.index.count;i++)b.i.push(g.index.getX(i)+b0);else for(i=0;i<p.count;i++)b.i.push(i+b0);
  }
  /* caja con cantos redondeados; s = cortes a lo largo de x (para curvarla) */
  function geo(w,h,d,r,s){
    if(!r&&!s)return new T.BoxGeometry(w,h,d);
    r=Math.min(r||.001,w/2,h/2,d/2);var K=r<.012?1:r<.04?2:3;
    function eje(l,m){var a=[],H=l/2,i;for(i=0;i<K;i++)a.push(-H+r*(1-Math.tan((K-i)/K*PI/4)));a[0]=-H;for(i=0;i<=m;i++)a.push(-(H-r)+2*(H-r)*i/m);for(i=1;i<=K;i++)a.push(H-r+r*Math.tan(i/K*PI/4));return a}
    var ex=eje(w,s||1),ey=eje(h,1),ez=eje(d,1),g=new T.BoxGeometry(1,1,1,ex.length-1,ey.length-1,ez.length-1),p=g.attributes.position,n=g.attributes.normal,c=function(v,a){return a[Math.round((v+.5)*(a.length-1))]},cl=function(v,H){return Math.max(-H,Math.min(H,v))};
    for(var i=0;i<p.count;i++){var x=c(p.getX(i),ex),y=c(p.getY(i),ey),z=c(p.getZ(i),ez),a=cl(x,w/2-r),b=cl(y,h/2-r),e=cl(z,d/2-r);N.set(x-a,y-b,z-e).normalize();p.setXYZ(i,a+N.x*r,b+N.y*r,e+N.z*r);n.setXYZ(i,N.x,N.y,N.z)}
    return g}
  function caja(m,w,h,d,x,y,z,r,o){o=o||{};var g=geo(w,h,d,r,o.s);
    if(o.R){var p=g.attributes.position,n=g.attributes.normal;for(var i=0;i<p.count;i++){var t=p.getX(i)/o.R,ra=o.R-p.getZ(i),s=Math.sin(t),c=Math.cos(t),nx=n.getX(i),nz=n.getZ(i);p.setX(i,ra*s);p.setZ(i,o.R-ra*c);n.setX(i,nx*c-nz*s);n.setZ(i,nx*s+nz*c)}}
    if(o.f){o.f(g);g.computeVertexNormals()}
    mete(m,g,x,y+h/2,z,o.rx,o.ry,o.rz,o)}
  function cil(m,ra,rb,h,x,y,z,o){o=o||{};mete(m,new T.CylinderGeometry(ra,rb,h,o.n||14,1),x,y+h/2,z,o.rx,0,o.rz,o)}
  function tubo(m,pts,r,x,y,z,ry){mete(m,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function(q){return new T.Vector3(q[0],q[1],q[2])})),pts.length*4,r,8,false),x||0,y||0,z||0,0,ry||0,0)}
  /* cuerpo de revolución ovalado: cada anillo = [alto, medio ancho, frente, fondo, forma]; forma 2 = óvalo, más = cuadrado */
  function anillos(m,l,x,y,z,o){o=o||{};var n=o.n||30,P=[],I=[],j,i;
    l.forEach(function(q){for(i=0;i<n;i++){var a=i/n*2*PI,c=Math.cos(a),s=Math.sin(a),e=2/(q[4]||2);P.push(q[1]*Math.sign(c)*Math.pow(Math.abs(c),e),q[0],(s>0?q[2]:q[3])*Math.sign(s)*Math.pow(Math.abs(s),e))}});
    for(j=0;j<l.length-1;j++)for(i=0;i<n;i++){var a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;I.push(a,c,b,b,c,d)}
    var u=l[l.length-1],k=P.length/3;P.push(0,u[0],0);for(i=0;i<n;i++)I.push((l.length-1)*n+i,k,(l.length-1)*n+(i+1)%n);
    var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();mete(m,g,x,y,z,0,(o.ry||0),0,o)}
  function tramo(m,l,o){o=o||{};var n=36,P=[],I=[],j,i;l.forEach(function(q){var me=(q[2]+q[3])/2,al=(q[2]-q[3])/2,e=2/q[4];for(i=0;i<n;i++){var a=i/n*2*PI,c=Math.cos(a),s=Math.sin(a);P.push(q[1]*Math.sign(c)*Math.pow(Math.abs(c),e)*(s>0?1-(q[5]||0)*Math.pow(s,1.5):1),me+al*Math.sign(s)*Math.pow(Math.abs(s),e),q[0])}});
    for(j=0;j<l.length-1;j++)for(i=0;i<n;i++){var a=j*n+i,b=j*n+(i+1)%n;I.push(a,b,a+n,b,b+n,a+n)}
    [0,l.length-1].forEach(function(j){var k=P.length/3,q=l[j];P.push(0,(q[2]+q[3])/2,q[0]);for(i=0;i<n;i++){var a=j*n+i,b=j*n+(i+1)%n;j?I.push(a,b,k):I.push(b,a,k)}});
    var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();mete(m,g,0,0,0,0,0,0,o)}
  /* almohadón inflado, con las puntas marcadas */
  function almo(m,w,h,d,x,y,z,rx,ry,rz,o){var g=new T.BoxGeometry(1,1,1,10,2,10),p=g.attributes.position;
    for(var i=0;i<p.count;i++){var a=p.getX(i)*2,b=p.getZ(i)*2,e=Math.pow(Math.max(0,1-Math.pow(Math.abs(a),2.6)),.5)*Math.pow(Math.max(0,1-Math.pow(Math.abs(b),2.6)),.5);p.setXYZ(i,a*w/2*(1-.07*(1-b*b)),p.getY(i)*2*h/2*(.06+.94*e),b*d/2*(1-.07*(1-a*a)))}
    g.computeVertexNormals();mete(m,g,x,y+h/2,z,rx,ry,rz,o)}
  function som3(w,d,x,z,y,f){var g=new T.PlaneGeometry(w+.22,d+.22);g.userData.propio=1;mete('sombra',g,x||0,y||.008,z||0,-PI/2,0,0,{l:1,c:f||1})}
  function hojas(m,n,ra,al,la,an,y0,ab){for(var i=0;i<n;i++){var a=az()*6.283,h=Math.pow(az(),.8),r=ra*(.15+.85*Math.sqrt(az()))*(1-.35*Math.abs(h-.45)),g=new T.PlaneGeometry(an,la,2,3),p=g.attributes.position;
      for(var k=0;k<p.count;k++){var t=p.getY(k)/la+.5;p.setX(k,p.getX(k)*Math.sin(PI*Math.min(1,.12+t*.88)));p.setZ(k,-t*t*la*.35+Math.abs(p.getX(k))*.35)}g.translate(0,la/2,0);g.computeVertexNormals();
      mete(m,g,Math.sin(a)*r*.75,y0+h*al,Math.cos(a)*r*.75,(ab||.9)-h*.45+az()*.4,a,0,{l:1,c:.62+.38*h+az()*.22})}}
  function canilla(m,a,f){tubo(m,[[0,0,0],[0,a*.8,0],[0,a,f*.25],[0,a,f*.8],[0,a*.86,f]],.011);cil(m,.02,.022,.02,0,0,0);caja(m,.012,.012,.07,.03,a*.35,0,.004)}
  function mesada(w,d,y,x,z,hu){var e=.04;if(!hu){caja('granito',w,e,d,x,y,z,.006);return} /* con el hueco de la bacha */
    var a=x-w/2,b=z-d/2,hx=hu[0]-hu[2]/2,hz=hu[1]-hu[3]/2,l=hx-a,r=w-l-hu[2],f=hz-b,k=d-f-hu[3];
    caja('granito',l,e,d,a+l/2,y,z);caja('granito',r,e,d,a+w-r/2,y,z);caja('granito',hu[2],e,f,hu[0],y,b+f/2);caja('granito',hu[2],e,k,hu[0],y,b+d-k/2)}
  function bacha(m,w,d,x,y,z,p){p=p||.17;var g=.012;caja(m,w,.01,d,x,y-p,z);caja(m,g,p,d,x-w/2,y-p,z);caja(m,g,p,d,x+w/2,y-p,z);caja(m,w,p,g,x,y-p,z-d/2);caja(m,w,p,g,x,y-p,z+d/2);cil('negro',.022,.022,.004,x,y-p+.01,z)}
  /* frentes de mueble: el cuerpo oscuro asoma como línea entre puertas */
  function frentes(m,w,h,x,y,z,nx,ny,o){var a=w/nx,b=h/ny;for(var i=0;i<nx;i++)for(var j=0;j<ny;j++)caja(m,a-.008,b-.008,.018,x-w/2+a*(i+.5),y+b*j+.004,z,.003,o)}
  function libros(x,y,z,n,g){var yy=y;for(var i=0;i<(n||3);i++){var h=.022+az()*.018;caja(['libro','salvia','blanco','lino'][i%4],.2-i*.012,h,.27-i*.02,x,yy,z,.003,{ry:(g||0)+az()*.3-.15});yy+=h}}
  function florero(m,x,y,z,e,t){e=e||1;anillos(m,[[0,.035*e,.035*e,.035*e],[.03*e,.055*e,.055*e,.055*e],[.1*e,.06*e,.06*e,.06*e],[.17*e,.03*e,.03*e,.03*e],[.2*e,.036*e,.036*e,.036*e],[.19*e,.026*e,.026*e,.026*e]],x,y,z,{n:18});if(t){entra(x,y+.17*e,z);hojas('oliva',26,.13*e,.2*e,.07*e,.022*e,0,.7);if(t>1)hojas('flor',20,.11*e,.2*e,.05*e,.045*e,.05*e,.8);sale()}}

  var P={
    alfombra:function(o){caja('alfombra',o.w,.018,o.d,0,.002,0,.008)},
    sofa:function(o){var w=o.w,d=o.d||.86,t=o.t||'gris',n=o.n||2,bi=o.bi?.16:0,bd=o.bd?.16:0,u=w-bi-bd,cx=(bi-bd)/2;som3(w,d,0,0,.024);
      caja(t,w,.2,d,0,.1,0,.035);[-1,1].forEach(function(i){[-1,1].forEach(function(j){cil('negro',.018,.014,.1,i*(w/2-.08),0,j*(d/2-.08))})});
      if(bi)caja(t,bi,.44,d,-w/2+bi/2,.14,0,.05);if(bd)caja(t,bd,.44,d,w/2-bd/2,.14,0,.05);
      caja(t,w-.01,.5,.16,0,.14,-d/2+.08,.05);
      for(var i=0;i<n;i++){var a=u/n,x=cx-u/2+a*(i+.5);caja(t,a-.012,.17,d-.2,x,.29,.09,.05,{f:function(g){var p=g.attributes.position;for(var k=0;k<p.count;k++)if(p.getY(k)>0){}}});almo(t,a-.03,.2,.44,x,.52,-d/2+.23,1.32,0,0)}
      (o.al||[]).forEach(function(q){almo(q[1],.42,.15,.42,q[0],.52,-d/2+.38,1.15,q[2]||0,0)})},
    esquinero:function(o){var d=o.d||.86,t=o.t||'gris';som3(d,d,0,0,.024);caja(t,d,.2,d,0,.1,0,.035);caja(t,d,.5,.16,0,.14,-d/2+.08,.05);caja(t,.16,.5,d,d/2-.08,.14,0,.05);caja(t,d-.17,.17,d-.17,-.08,.29,.08,.05);almo(t,.6,.19,.42,-.1,.52,-d/2+.23,1.32,0,0);almo(t,.6,.19,.42,d/2-.23,.52,.1,1.32,-PI/2,0)},
    ratona:function(o){som3(o.w,o.d,0,0,.024);caja('nogal',o.w,.045,o.d,0,.33,0,.014);caja('nogal',o.w-.1,.022,o.d-.1,0,.12,0,.005);[-1,1].forEach(function(i){[-1,1].forEach(function(j){caja('negro',.03,.33,.03,i*(o.w/2-.05),0,j*(o.d/2-.05),.004)})});
      libros(-o.w*.02,.375,-o.d*.24,3,.2);florero('ceramica',.02,.375,o.d*.2,.8,1);cil('oro',.05,.05,.012,.14,.375,o.d*.05)},
    tele:function(o){var w=o.w||1.55,d=.36;som3(w,d);caja('negro',w-.06,.3,d-.05,0,.1,0);frentes('nogal',w-.02,.3,0,.1,d/2-.012,4,1,{v:0});caja('nogal',w,.028,d,0,.4,0,.006);[-1,1].forEach(function(i){[-1,1].forEach(function(j){caja('negro',.025,.1,.025,i*(w/2-.12),0,j*.1)})});
      caja('negro',.34,.012,.2,0,.428,-.02,.004);caja('negro',.05,.08,.03,0,.44,-.05);caja('negro',1.2,.62,.026,0,.5,-.04,.008);caja('vidrion',1.18,.6,.006,0,.51,-.024);florero('ceramica',-w/2+.12,.428,.02,.85,1)},
    /* mesa con sus sillas: s = [arriba, abajo, izquierda, derecha]; r:1 = redonda u ovalada */
    mesa:function(o){var w=o.w,d=o.d||o.w,s=o.s||[],sep=o.sep===undefined?.12:o.sep,t=o.silla||'silla',i,n;
      if(o.r){som3(w,d,0,0,.008,.8);anillos('nogal',[[0,w/2-.03,d/2-.03,d/2-.03],[.012,w/2,d/2,d/2],[.03,w/2,d/2,d/2],[.036,w/2-.01,d/2-.01,d/2-.01]],0,.72,0,{n:44});anillos('nogal',[[0,Math.min(.3,w*.27),Math.min(.3,d*.27),Math.min(.3,d*.27)],[.03,.24*Math.min(1,w),.24*Math.min(1,d),.24*Math.min(1,d)],[.12,.07,.07,.07],[.72,.09,.09,.09]],0,0,0,{n:24});if(!o.limpia)florero('ceramica',0,.757,0,1.2,2);
        n=s[0]||0;for(i=0;i<n;i++){var a=(o.g0||0)*PI/180+i/n*2*PI;entra(Math.sin(a)*(w/2+sep),0,Math.cos(a)*(d/2+sep),a*180/PI+180);P[t](o);sale()}return}
      if(o.ext){som3(w,d);for(i=0;i<Math.round(d/.13);i++)caja('nogal',w,.035,d/Math.round(d/.13)-.008,0,.71,-d/2+d/Math.round(d/.13)*(i+.5),.004);[-1,1].forEach(function(q){caja('nogal',.09,.71,.09,q*(w/2-.14),0,d/2-.12);caja('nogal',.09,.71,.09,q*(w/2-.14),0,-d/2+.12);caja('nogal',.07,.07,d-.2,q*(w/2-.14),.63,0)});if(!o.limpia)florero('ceramica',0,.745,0,1.1,1)}else P.comedor(o);
      [[0,-1,0],[1,1,180]].forEach(function(q){n=s[q[0]]||0;for(i=0;i<n;i++){entra(-w/2+w*(i+.5)/n,0,q[1]*(d/2+sep),q[2]);P[t](o);sale()}});
      [[2,-1,90],[3,1,-90]].forEach(function(q){n=s[q[0]]||0;for(i=0;i<n;i++){entra(q[1]*(w/2+sep),0,-d/2+d*(i+.5)/n,q[2]);P[t](o);sale()}});
      if(o.bancos)[-1,1].forEach(function(q){entra(0,0,q*(d/2+.2));P.banco({w:w*.92});sale()})},
    banco:function(o){som3(o.w,.36);caja('nogal',o.w,.045,.17,0,.41,-.09,.006);caja('nogal',o.w,.045,.17,0,.41,.09,.006);[-1,1].forEach(function(i){caja('nogal',.07,.41,.3,i*(o.w/2-.12),0,0,.004)})},
    bancoresp:function(o){P.banco(o);[.56,.7].forEach(function(y){caja('nogal',o.w,.1,.03,0,y,-.21-(y-.56)*.3,.004,{rx:-.15})});[-1,1].forEach(function(i){caja('nogal',.05,.42,.04,i*(o.w/2-.12),.4,-.2,.004,{rx:-.15})})},
    silext:function(){som3(.5,.5);[-1,1].forEach(function(i){caja('negro',.03,.62,.03,i*.24,0,.2,.004);caja('negro',.03,.82,.03,i*.24,0,-.22,.004);caja('negro',.045,.02,.46,i*.24,.62,-.01,.006)});caja('lino',.46,.06,.46,0,.41,0,.025);caja('negro',.46,.02,.03,0,.395,.21);for(var j=0;j<4;j++)caja('mimbre',.46,.045,.016,0,.52+j*.075,-.225,.004)},
    ratonar:function(o){var e=(o.w||.8)/2;som3(o.w||.8,o.w||.8,0,0,.024);anillos('nogal',[[0,e-.02,e-.02,e-.02],[.012,e,e,e],[.035,e,e,e],[.042,e-.012,e-.012,e-.012]],0,.33,0,{n:36});for(var i=0;i<3;i++){var a=i*2.094+.4;cil('nogal',.022,.016,.33,Math.sin(a)*e*.65,0,Math.cos(a)*e*.65)}if(o.w>.55){libros(-e*.3,.372,0,3,.3);florero('ceramica',e*.35,.372,.03,.8,1)}},
    sillon:function(o){P.sofa({w:o.w||.86,d:o.d||.84,n:1,bi:1,bd:1,t:o.t,al:o.al})},
    camastro:function(o){som3(.68,1.9);[-1,1].forEach(function(i){caja('roble',.05,.06,1.9,i*.32,.24,0,.006);[-.8,.8].forEach(function(z){caja('roble',.05,.25,.05,i*.32,0,z,.004)})});for(var i=0;i<9;i++)caja('roble',.62,.02,.09,0,.27,-.1+i*.115,.002);caja('lona',.62,.09,1.25,0,.29,.3,.035);caja('lona',.62,.09,.68,0,.4,-.58,.035,{rx:.42});if(!o.sin)almo('lino',.42,.11,.26,0,.56,-.74,.42,0,0)},
    sombrilla:function(o){cil('barro',.25,.25,.07,0,0,0,{n:24});cil('roble',.022,.022,2.2,0,.06,0);mete('lona',new T.ConeGeometry(o.r||1.25,.42,8,1,true),0,2.15,0,0,.39,0)},
    /* mueble bajo para cualquier uso: estante, vajillero, biblioteca (h hasta 1,05) */
    mueble:function(o){var w=o.w,d=o.d||.4,hh=o.h||.85,n=o.n||Math.max(1,Math.round(w/.5));som3(w,d);caja('negro',w-.04,.06,d-.06,0,0,-.01);caja(o.m||'roble',w,hh-.06,d-.02,0,.06,-.01,.004);frentes(o.m||'roble',w-.02,hh-.1,0,.07,d/2-.018,n,o.f||1);if(hh<.99&&!o.limpio){libros(-w*.28,hh,0,3);florero('ceramica',w*.3,hh,0,1.1,1)}},
    biblioteca:function(o){var w=o.w,d=o.d||.32,hh=o.h||1.03,n=Math.max(1,Math.round(w/.7)),a=w/n,i,j,k,m=o.m||'roble';som3(w,d);caja(m,w,hh,.02,0,0,-d/2+.01);for(i=0;i<=n;i++)caja(m,.025,hh,d,-w/2+.0125+(w-.025)*i/n,0,0);[0,.33,.66,hh-.025].forEach(function(y){caja(m,w,.025,d,0,y,0)});
      for(i=0;i<n;i++)for(j=0;j<3;j++){var x=-w/2+a*i+.05,li=x+a*(.55+az()*.3);while(x<li){k=.025+az()*.025;caja(['libro','salvia','blanco','lino','azul','cuero'][Math.floor(az()*6)],k-.003,.18+az()*.08,.2,x+k/2,.026+j*.33,.01,0);x+=k}}},
    hogar:function(o){var w=o.w,d=o.d||.6,m=o.m||'pared',b=Math.min(.8,w*.55);caja(m,(w-b)/2,1.05,d,-(w+b)/4,0,0);caja(m,(w-b)/2,1.05,d,(w+b)/4,0,0);caja(m,b,.3,d,0,.75,0);caja('negro',b,.75,.05,0,0,-d/2+.03);caja('gres',b,.12,d,0,0,0);[-.1,0,.1].forEach(function(z,i){cil('nogal',.045,.045,b*.6,(i%2)*.04-.02,.165-b*.3+(i%2)*.05,z,{rz:PI/2})});[[-.12,.14],[0,.2],[.1,.13]].forEach(function(q){anillos('fuego',[[0,.03,.03,.03],[q[1]*.4,.045,.03,.03],[q[1],.004,.004,.004]],q[0],.24,0,{n:10,l:1})})},
    salamandra:function(){som3(.5,.45);caja('negro',.5,.55,.4,0,.12,0,.02);caja('vidrion',.36,.3,.01,0,.24,.2);[-1,1].forEach(function(i){caja('negro',.04,.12,.04,i*.2,0,.14);caja('negro',.04,.12,.04,i*.2,0,-.14)});cil('negro',.07,.07,.38,0,.67,-.05)},
    banera:function(o){var w=o.w||1.6,d=o.d||.75;anillos('losa',[[0,w/2-.05,d/2-.04,d/2-.04,6],[.08,w/2-.01,d/2-.01,d/2-.01,6],[.5,w/2,d/2,d/2,7],[.53,w/2-.01,d/2-.01,d/2-.01,7],[.53,w/2-.07,d/2-.07,d/2-.07,5],[.42,w/2-.1,d/2-.09,d/2-.09,4.4],[.15,w/2-.18,d/2-.15,d/2-.15,3.4],[.13,w/2-.4,d/2-.25,d/2-.25,3]],0,0,0,{n:44});entra(-w/2+.07,.53,0,90);canilla('acero',.14,.14);sale();cil('acero',.022,.022,.004,-w/2+.35,.132,0)},
    jacuzzi:function(o){var r=(o.w||1.6)/2;anillos('losa',[[0,r-.03,r-.03,r-.03,o.f||2],[.5,r,r,r,o.f||2],[.55,r-.02,r-.02,r-.02,o.f||2],[.55,r-.13,r-.13,r-.13,o.f||2],[.4,r-.17,r-.17,r-.17,o.f||2],[.38,r-.2,r-.2,r-.2,o.f||2]],0,0,0,{n:44});anillos('aguac',[[0,r-.17,r-.17,r-.17,o.f||2],[.004,r-.17,r-.17,r-.17,o.f||2]],0,.42,0,{n:44,l:1});for(var i=0;i<6;i++){var a=i*PI/3+PI/6;cil('acero',.035,.035,.012,Math.cos(a)*(r-.38),.424,Math.sin(a)*(r-.38))}},
    /* ducha: rectángulo con mampara en los lados que se pidan: v = 'f' frente, 'i' izquierda, 'd' derecha */
    ducha:function(o){var w=o.w,d=o.d;caja('blancop',w,.03,d,0,0,0,.008);cil('acero',.045,.045,.006,0,.03,0);cil('acero',.09,.09,.012,0,.98,-d/2+.22,{n:20});tubo('acero',[[0,.98,-d/2+.02],[0,1.0,-d/2+.1],[0,.99,-d/2+.22]],.009);(o.v===undefined?'f':o.v).split('').forEach(function(q){entra(q==='i'?-w/2:q==='d'?w/2:0,0,q==='f'?d/2:0,q==='f'?0:90);P.vidrioducha({w:q==='f'?w:d});sale()})},
    pie:function(o){som3(.45,.38);cil('losa',.08,.1,.7,0,0,-.04,{n:20});anillos('losa',[[0,.12,.1,.1,2.4],[.08,.25,.2,.18,2.6],[.13,.27,.22,.2,2.8],[.135,.255,.205,.185,2.8],[.12,.23,.17,.14,2.5],[.05,.14,.1,.08,2.2]],0,.68,0,{n:32});entra(0,.8,-.15);canilla('acero',.12,.12);sale()},
    caracol:function(o){var r=o.r||.75,n=o.n||12,v=(o.v||300)*PI/180,H=o.h||1.05,i;cil('negro',.045,.045,H+.0,0,0,0);for(i=0;i<n;i++){var a=(o.g0||0)*PI/180+v*(i+.5)/n,y=H*(i+1)/n-.04,g=new T.CylinderGeometry(r,r,.04,5,1,false,-v/n/2-.02,v/n+.04);mete('roble',g,0,y+.02,0,0,a,0,{v:0});cil('negro',.008,.008,Math.max(.02,Math.min(.85,1.07-y)),Math.sin(a)*(r-.03),y+.04,Math.cos(a)*(r-.03))}},
    baranda:function(o){var w=o.w,n=Math.max(2,Math.round(w/.14));if(o.vidrio){caja('vidrio',w,.9,.012,0,.05,0,0,{l:1});caja('acero',w,.03,.04,0,.95,0,.006)}else{for(var i=0;i<=n;i++)cil('negro',.008,.008,.9,-w/2+w*i/n,.02,0,{n:6});caja('negro',w,.03,.045,0,.92,0,.006)}},
    columna:function(o){caja(o.m||'pared',o.w||.25,o.h||1.05,o.d||o.w||.25,0,0,0)},
    chulengo:function(){som3(1,.6);[-1,1].forEach(function(i){[-1,1].forEach(function(j){caja('negro',.03,.55,.03,i*.4,0,j*.2)})});cil('negro',.27,.27,.95,0,.72-.475,0,{n:26,rz:PI/2});tubo('acero',[[-.2,0,0],[0,0,.03],[.2,0,0]],.01,0,.72,.28);caja('nogal',.25,.02,.4,.62,.62,0,.004)},
    cesto:function(){anillos('mimbre',[[0,.15,.15,.15],[.03,.18,.18,.18],[.42,.21,.21,.21],[.44,.19,.19,.19],[.4,.18,.18,.18]],0,0,0,{n:24})},
    cuadro2:function(){},
    /* verde de afuera */
    arbusto:function(o){var e=o.e||1,m=o.t==='flor'?'hoja':o.t||'hoja';som3(1*e,1*e,0,0,.01,1);hojas(m,Math.round(230*Math.min(1.5,e)),.5*e,.62*e,.17*Math.sqrt(e),.085*Math.sqrt(e),.03,1.15);if(o.t==='flor')hojas(o.c||'violeta',46,.5*e,.72*e,.1,.075,.12,.6)},
    palmerita:function(o){var e=o.e||1;som3(.9*e,.9*e,0,0,.01,.8);for(var i=0;i<15;i++){var a=i*2.4,g=new T.PlaneGeometry(.17*e,.95*e,2,7),p=g.attributes.position,al=.35+az()*.75;for(var k=0;k<p.count;k++){var t=p.getY(k)/(.95*e)+.5;p.setXYZ(k,p.getX(k)*Math.sin(PI*Math.min(1,.08+t*.92)),Math.sin(al)*t*e*1.0-t*t*.55*e,t*Math.cos(al)*e*.95+Math.abs(p.getX(k))*-.2)}g.computeVertexNormals();mete('hoja',g,0,.1,0,0,a,0,{l:1,c:.7+az()*.35})}},
    arbol:function(o){var e=o.e||1;som3(2*e,2*e,0,0,.01,.7);tubo('nogal',[[0,0,0],[.03,.5*e,.02],[-.02,1*e,0]],.06*e);hojas(o.t||'hoja',Math.round(420*Math.min(1.3,e)),1.05*e,1.2*e,.26*e,.13*e,.75*e,1.2)},
    cerco:function(o){var w=o.w,d=o.d||.4,hh=o.h||.7,n=Math.min(1100,Math.round(w*(2*hh+d)*62));caja('cesped',w-.1,hh-.09,d-.12,0,0,0,.05,{c:.45});for(var i=0;i<n;i++){var g=new T.PlaneGeometry(.1,.15,1,1),q=az()*(2*hh+d),x=(az()-.5)*(w-.06),y,z;if(q<hh){y=q;z=d/2-.04}else if(q<hh+d){y=hh-.06;z=q-hh-d/2}else{y=q-hh-d;z=-d/2+.04}mete('cesped',g,x,y,z,-1.0+az()*2,az()*6.28,0,{l:1,c:.62+.5*(y/hh)*(.6+az()*.5)})}},
    cantero:function(o){var w=o.w,d=o.d||.6,n=Math.max(1,Math.round(w/(o.p||.75)));caja('tierra',w,.05,d,0,0,0,.01);for(var i=0;i<n;i++){entra(-w/2+w*(i+.5)/n+(az()-.5)*.1,.03,(az()-.5)*d*.25,az()*360);P.arbusto({e:Math.min(d*1.15,.95)*(.75+az()*.35),t:(o.t||['hoja','oliva','flor'])[i%(o.t||[1,2,3]).length]});sale()}},
    /* muebles varios */
    camacuna:function(){som3(.7,1.3);caja('blancop',.68,.12,1.28,0,.3,0,.01);[-1,1].forEach(function(i){caja('blancop',.7,.55,.03,0,.3,i*.63);for(var j=0;j<11;j++)caja('blancop',.018,.5,.018,i*.33,.32,-.58+j*.116);caja('blancop',.03,.03,1.28,i*.33,.82,0)});caja('lino',.62,.1,1.2,0,.42,0,.03)},
    sillapuesto:function(o){P.sillon1(o)},
    maceta:function(o){P.planta({e:(o.e||1)*.6,t:o.t})},
    comedor:function(o){var w=o.w,d=o.d;som3(w,d,0,0,.008,.8);caja('nogal',w,.04,d,0,.715,0,.012);caja('nogal',w-.24,.06,.03,0,.655,d/2-.1);caja('nogal',w-.24,.06,.03,0,.655,-d/2+.1);
      [-1,1].forEach(function(i){[-1,1].forEach(function(j){cil('nogal',.036,.022,.72,i*(w/2-.1),0,j*(d/2-.1))})});
      if(o.limpia)return;if(w<1.2){florero('ceramica',0,.755,0,1.15,2);return}caja('lino',w*.62,.004,.34,0,.755,0);florero('ceramica',-.12,.759,0,1.25,2);anillos('barro',[[0,.07,.07,.07],[.05,.14,.14,.14],[.065,.15,.15,.15],[.06,.14,.14,.14],[.02,.07,.07,.07]],.38,.759,0,{n:22});[[.35,.02],[.42,.03],[.38,-.04]].forEach(function(q){mete('fruta',new T.SphereGeometry(.036,12,9),q[0],.815,q[1])})},
    silla:function(){som3(.4,.4);[-1,1].forEach(function(i){cil('nogal',.017,.011,.45,i*.19,0,.18,{rx:-.06,rz:i*.06});cil('nogal',.018,.011,.47,i*.18,0,-.19,{rx:.12,rz:i*.05});cil('nogal',.012,.015,.34,i*.185,.44,-.215,{rx:-.16})});
      caja('nogal',.42,.03,.42,0,.425,0,.01);caja('lino',.47,.06,.46,0,.45,0,.028);caja('lino',.46,.25,.05,0,.6,-.29,.024,{s:8,R:.55,rx:-.14});},
    banqueta:function(){som3(.34,.34);[45,135,225,315].forEach(function(a){a*=PI/180;cil('nogal',.016,.012,.64,Math.sin(a)*.15,0,Math.cos(a)*.15,{rx:-Math.cos(a)*.1,rz:Math.sin(a)*.1})});mete('negro',new T.TorusGeometry(.18,.008,6,26),0,.24,0,PI/2);
      anillos('lino',[[0,.17,.17,.17],[.02,.2,.2,.2],[.05,.2,.2,.2],[.07,.17,.17,.17],[.075,.08,.08,.08]],0,.62,0,{n:24});caja('nogal',.42,.12,.022,0,.78,-.19,.01,{s:10,R:.22});[-1,1].forEach(function(i){cil('nogal',.01,.01,.17,i*.12,.64,-.155)})},
    isla:function(o){var w=o.w,d=o.d;som3(w,d);if(o.simple){caja('negro',w-.12,.08,d-(o.vuelo||.3)-.1,0,0,-(o.vuelo||.3)/2);var v=o.vuelo===undefined?.3:o.vuelo,hu=o.bx!==undefined?[o.bx,-d/2+.3,o.bw||.6,.38]:null;caja('grafito',w-.06,hu?.62:.8,d-v-.03,0,.08,-v/2);if(hu){caja('grafito',w-.06,.8,.03,0,.08,d/2-v-.03);[-1,1].forEach(function(i){caja('grafito',.03,.8,d-v-.03,i*(w/2-.045),.08,-v/2)})}frentes('grafito',w-.06,.78,0,.09,-d/2+.01,Math.max(2,Math.round(w/.55)),1);mesada(w,d,.88,0,0,hu);if(hu){bacha('acero',hu[2],hu[3],hu[0],.915,hu[1],.17);entra(hu[0],.92,hu[1]+.24,180);canilla('acero',.28,.2);sale()}if(o.anafe!==undefined){caja('vidrion',.6,.012,.48,o.anafe,.92,-.12,.004)}var la=(o.bx!==undefined?o.bx:o.anafe||0)>0?-1:1;caja('pino',.42,.022,.28,la*w*.22,.92,.02,.008,{ry:.12});florero('ceramica',la*w*.38,.92,-.05,1,1);[[-.04,0],[.04,.05],[.01,-.04]].forEach(function(q){mete('fruta',new T.SphereGeometry(.034,12,9),la*w*.22+q[0],.975,q[1]+.02)});return}caja('grafito',w-.1,.64,d-.16,0,.08,0);caja('negro',w-.12,.08,d-.2,0,0,0);caja('nogal',w-.08,.86,.02,0,.01,d/2-.07,.003,{v:0});
      [-1,1].forEach(function(i){caja('granito',.04,.88,d,i*(w/2-.02),0,0)});frentes('grafito',w-.1,.78,0,.09,-d/2+.075,4,1);
      var hx=o.bx||.45,hz=-.18;mesada(w,d,.88,0,0,[hx,hz,.78,.42]);bacha('acero',.37,.4,hx-.195,.915,hz,.17);bacha('acero',.37,.4,hx+.195,.915,hz,.17);entra(hx,.92,hz+.27,180);canilla('acero',.3,.24);sale();
      caja('roble',.42,.022,.28,-.42,.92,.05,.008,{ry:.12});florero('ceramica',-.75,.92,-.12,1,1);[[-.46,0],[-.38,.05],[-.41,-.04]].forEach(function(q){mete('fruta',new T.SphereGeometry(.034,12,9),q[0],.975,q[1])})},
    cocina:function(o){var w=o.w,d=o.d||.6,n=Math.round(w/.55),a=o.ax||0;caja('negro',w,.08,d-.08,0,0,-.03);caja('negro',w,.8,d-.04,0,.08,-.02);
      var li=-w/2,ld=a-.3;frentes('grafito',ld-li,.79,(li+ld)/2,.085,d/2-.03,Math.round((ld-li)/.5),1);frentes('grafito',w/2-(a+.3),.79,(w/2+a+.3)/2,.085,d/2-.03,Math.max(1,Math.round((w/2-a-.3)/.5)),3);
      caja('acero',.59,.79,.02,a,.085,d/2-.03,.004);caja('vidrion',.5,.42,.008,a,.2,d/2-.014);tubo('acero',[[-.24,0,0],[0,0,.012],[.24,0,0]],.01,a,.68,d/2+.01);
      mesada(w,d,.88,0,0);caja('vidrion',.6,.012,.5,a,.92,0,.004);
      [[-.16,-.12,.05],[.16,-.12,.04],[-.16,.11,.04],[.16,.11,.055]].forEach(function(q){cil('fierro',q[2],q[2],.012,a+q[0],.932,q[1]);cil('acero',q[2]*.55,q[2]*.6,.006,a+q[0],.944,q[1]);caja('fierro',.2,.01,.012,a+q[0],.954,q[1]);caja('fierro',.012,.01,.2,a+q[0],.954,q[1])});
      anillos('grafito',[[0,.095,.095,.095],[.01,.1,.1,.1],[.09,.1,.1,.1],[.095,.104,.104,.104],[.102,.1,.1,.1],[.115,.03,.03,.03]],a-.16,.964,-.12,{n:24});cil('oro',.016,.012,.024,a-.16,1.075,-.12);
      caja('roble',.3,.018,.42,-w/2+.45,.92,.02,.006);cil('ceramica',.045,.045,.13,-w/2+.95,.92,-.16);cil('ceramica',.038,.038,.1,-w/2+1.06,.92,-.17);florero('ceramica',w/2-.22,.92,-.08,1,1)},
    /* bajomesada corrido: w, d; ax = centro del horno con anafe, bx = centro de la bacha (uno, los dos o ninguno) */
    bajo:function(o){var w=o.w,d=o.d||.6,tr=[],ha=o.ax!==undefined,hb=o.bx!==undefined,li=-w/2;som3(w,d);caja('negro',w-.02,.08,d-.08,0,0,-.03);
      var hu=hb?[Math.max(-w/2+.3,Math.min(w/2-.3,o.bx)),.0,Math.min(o.bw||.6,w-.12),.38]:null;
      if(hb){var a=hu[0]-hu[2]/2-.03,b=hu[0]+hu[2]/2+.03;if(a+w/2>.04)caja('grafito',a+w/2,.8,d-.04,(a-w/2)/2,.08,-.02);if(w/2-b>.04)caja('grafito',w/2-b,.8,d-.04,(b+w/2)/2,.08,-.02);caja('grafito',b-a,.62,d-.04,(a+b)/2,.08,-.02);caja('grafito',b-a,.8,.02,(a+b)/2,.08,d/2-.05)}else caja('grafito',w-.01,.8,d-.04,0,.08,-.02);
      if(ha)tr.push([li,o.ax-.3],[o.ax+.3,w/2]);else tr.push([li,w/2]);
      tr.forEach(function(q){var l=q[1]-q[0];if(l>.12)frentes('grafito',l,.79,(q[0]+q[1])/2,.085,d/2-.03,Math.max(1,Math.round(l/.5)),1)});
      mesada(w,d,.88,0,0,hu);if(hb){bacha('acero',hu[2],hu[3],hu[0],.915,0,.17);entra(hu[0],.92,-d/2+.08);canilla('acero',.27,.2);sale()}
      if(ha){caja('acero',.59,.79,.02,o.ax,.085,d/2-.03,.004);caja('vidrion',.5,.42,.008,o.ax,.2,d/2-.014);tubo('acero',[[-.24,0,0],[0,0,.012],[.24,0,0]],.01,o.ax,.68,d/2+.01);caja('vidrion',.6,.012,.5,o.ax,.92,0,.004);[[-.16,-.12,.05],[.16,-.12,.04],[-.16,.11,.04],[.16,.11,.055]].forEach(function(q){cil('fierro',q[2],q[2],.012,o.ax+q[0],.932,q[1]);caja('fierro',.2,.01,.012,o.ax+q[0],.946,q[1]);caja('fierro',.012,.01,.2,o.ax+q[0],.946,q[1])});anillos('grafito',[[0,.095,.095,.095],[.01,.1,.1,.1],[.09,.1,.1,.1],[.095,.104,.104,.104],[.102,.1,.1,.1],[.115,.03,.03,.03]],o.ax-.16,.954,-.12,{n:22})}
      if(o.deco)florero('ceramica',o.deco,.92,-.1,1,1)},
    heladera:function(o){var w=.66,d=.66,h=o.h||1.04;som3(w,d);caja('grafito',w-.01,h,d-.06,0,.02,-.03,.01);caja('acero',w/2-.004,h-.02,.05,-w/4,.03,d/2-.035,.014);caja('acero',w/2-.004,h-.02,.05,w/4,.03,d/2-.035,.014);[-1,1].forEach(function(i){tubo('acero',[[0,0,0],[0,0,.03],[0,.3,.035],[0,.6,.03],[0,.6,0]],.009,i*.035,.3,d/2-.01)})},
    placard:function(o){var w=o.w,d=o.d,h=o.h||1.04,n=o.n||3;caja('beige',w,h,d-.04,0,0,-.02);var a=w/n;for(var i=0;i<n;i++){var x=-w/2+a*(i+.5);caja('beige',a-.05,h-.05,.014,x,.03,d/2-.03+(i%2?.012:0));}
      for(i=0;i<=n;i++)caja('negro',.026,h,.04,Math.max(-w/2+.013,Math.min(w/2-.013,-w/2+a*i)),0,d/2-.02);caja('negro',w,.028,.04,0,0,d/2-.02);caja('negro',w,.028,.04,0,h-.028,d/2-.02)},
    vestidor:function(o){var w=o.w,d=o.d,h=1.03,n=o.n||3,a=w/n,i,j;caja('beige',w,h,.02,0,0,-d/2+.01);for(i=0;i<=n;i++)caja('beige',.025,h,d,-w/2+.0125+(w-.025)*i/n,0,0);
      for(i=0;i<n;i++){var x=-w/2+a*(i+.5);caja('beige',a-.03,.02,d-.02,x,.05,0);caja('beige',a-.03,.02,d-.02,x,.86,0);
        if((i+(o.p||0))%2){frentes('beige',a-.03,.42,x,.07,d/2-.02,1,2);caja('beige',a-.03,.02,d-.02,x,.5,0);for(j=0;j<2;j++){var yy=.52;for(var k=0;k<3;k++){caja(['lino','salvia','blanco','gris'][(k+j+i)%4],.27,.045,.32,x-a*.22+j*a*.42,yy,.02,.02);yy+=.047}}}
        else{tubo('acero',[[-a/2+.02,0,0],[0,0,0],[a/2-.02,0,0]],.01,x,.8,0);for(j=0;j<9;j++)caja(['salvia','lino','blanco','gris','beige'][(j*3+i)%5],.035,.6-.1*((j*7)%3)/2,.4,x-a/2+.07+j*(a-.14)/8,.17+.1*((j*7)%3)/2,0,.014)}
        if(i%2)for(j=0;j<2;j++)caja('mimbre',.28,.15,.3,x-a*.22+j*a*.42,.88,0,.02);else{var y2=.88;for(k=0;k<3;k++){caja(['lino','blanco','salvia'][k],.36,.045,.3,x,y2,0,.02);y2+=.046}}}},
    cama:function(o){var w=o.w,l=o.l||2.05,man=o.m||'salvia';som3(w+.1,l+.05,0,0,.022);
      var nh=Math.round((w+.14)/.2);for(var i=0;i<nh;i++)caja('lino',(w+.14)/nh-.004,.98,.09,-(w+.14)/2+(w+.14)/nh*(i+.5),.04,-l/2-.03,.035);
      caja('lino',w,.24,l,0,.07,0,.03);caja('blanco',w-.03,.2,l-.03,0,.3,0,.07);
      var arr=function(am,fr){return function(g){var p=g.attributes.position;for(var k=0;k<p.count;k++){var x=p.getX(k),y=p.getY(k),z=p.getZ(k);if(y>0)p.setY(k,y+am*(Math.sin(x*fr+z*3)+Math.sin(z*fr*.8-x*4)));else p.setX(k,x*(1+.012*Math.sin(z*17)))}}};
      function pano(m,an,al,la,z,y,r,am,fr,sz){var nx=26,nz=sz||26,g=new T.PlaneGeometry(1,1,nx,nz),p=g.attributes.position,H=an/2,rr=.07;g.userData.propio=0;
        for(var k=0;k<p.count;k++){var s=p.getX(k)*(an+2*al),t=p.getY(k)*(la+(r?al*1.6:0)),b=Math.abs(s)-(H-rr),x,yy;
          if(b<=0){x=Math.abs(s);yy=0}else if(b<rr*1.571){x=H-rr+rr*Math.sin(b/rr);yy=-rr*(1-Math.cos(b/rr))}else{x=H+.012*Math.sin(t*21);yy=-rr-(b-rr*1.571)}
          var zz=t,tope=la/2,pie=(r?-t-(tope-rr)+al*.8:-1);if(r){zz=t+al*.8;var c=-zz-(tope-rr);if(c>0){if(c<rr*1.571){zz=-(tope-rr+rr*Math.sin(c/rr));yy-=rr*(1-Math.cos(c/rr))}else{zz=-tope-.012*Math.sin(s*19);yy-=rr+c-rr*1.571}}}
          if(b<0)yy+=am*(Math.sin(s*fr+t*4)+.7*Math.sin(t*fr*.9-s*5));p.setXYZ(k,Math.sign(s)*x,yy,-zz)}
        g.computeVertexNormals();mete(m,g,0,y,z)}
      pano('blanco',w+.03,.3,l*.7,l*.15,.565,1,.007,13);pano('lino',w+.045,.05,.3,-l*.17,.585,0,.005,15,8);
      pano(man,w+.1,.31,.56,l*.27,.594,0,.006,26,14);
      if(w>1.2){[-1,1].forEach(function(i){almo('blanco',w*.45,.2,.48,i*w*.235,.5,-l/2+.27,.55,0,0);almo('lino',w*.4,.17,.4,i*w*.225,.53,-l/2+.42,.75,0,0)});almo(man,.62,.15,.32,0,.56,-l/2+.6,.8,0,0)}
      else{almo('blanco',w*.8,.2,.46,0,.5,-l/2+.27,.55,0,0);almo(man,.46,.15,.34,0,.53,-l/2+.43,.8,0,0)}},
    mesaluz:function(o){som3(.46,.4);caja('negro',.4,.36,.34,0,.1,0);caja('roble',.46,.025,.4,0,.47,0,.006);caja('roble',.02,.4,.39,-.22,.08,0);caja('roble',.02,.4,.39,.22,.08,0);frentes('roble',.41,.36,0,.1,.18,1,2,{v:0});[-1,1].forEach(function(i){cil('negro',.012,.01,.1,i*.18,0,.14);cil('negro',.012,.01,.1,i*.18,0,-.14)});
      if(o.f){florero('ceramica',0,.495,0,.9,2);return}cil('ceramica',.03,.055,.18,.03,.495,-.02);anillos('blanco',[[0,.12,.12,.12],[.17,.1,.1,.1],[.171,.09,.09,.09]],.03,.68,-.02,{n:22,l:1});libros(-.12,.495,.06,2)},
    escritorio:function(o){var w=o.w,d=o.d||.58;som3(w,d,0,0,.008,.7);caja('roble',w,.03,d,0,.72,0,.006);[-1,1].forEach(function(i){caja('negro',.03,.72,.03,i*(w/2-.04),0,d/2-.05);caja('negro',.03,.72,.03,i*(w/2-.04),0,-d/2+.05);caja('negro',.03,.03,d-.1,i*(w/2-.04),0,0)});caja('roble',w-.12,.1,d-.08,0,.62,-.02);
      caja('acero',.33,.014,.23,0,.75,.02,.005);caja('negro',.28,.002,.12,0,.764,-.0);caja('acero',.33,.21,.01,0,.757,-.12,.004,{rx:-.28});caja('vidrion',.31,.19,.004,0,.768,-.112,0,{rx:-.28});libros(-w*.33,.75,-.03,4);florero('ceramica',w*.34,.75,-.08,1,o.f||1)},
    sillon1:function(){som3(.62,.6);cil('negro',.02,.02,.32,0,.06,0);for(var i=0;i<5;i++){var a=i*1.2566;caja('negro',.03,.025,.28,Math.sin(a)*.14,.045,Math.cos(a)*.14,.008,{ry:a});cil('negro',.022,.022,.045,Math.sin(a)*.27,0,Math.cos(a)*.27)}
      caja('lino',.5,.09,.5,0,.38,.01,.04);caja('lino',.8,.3,.06,0,.5,-.24,.028,{s:14,R:.3});},
    butaca:function(o){som3(.76,.74,0,0,.022);cil('nogal',.27,.27,.07,0,.02,0,{n:26});anillos('boucle',[[0,.33,.34,.33,2.4],[.03,.36,.37,.36,2.4],[.2,.37,.38,.37,2.4],[.27,.35,.36,.35,2.4],[.3,.28,.29,.28,2.3],[.305,.12,.12,.12]],0,.09,0,{n:34});caja('boucle',1.3,.42,.17,0,.28,-.39,.08,{s:22,R:.4});almo('salvia',.4,.14,.36,.02,.42,-.14,1.05,.1,0)},
    puf:function(){som3(.44,.44,0,0,.022);anillos('mimbre',[[0,.18,.18,.18],[.03,.23,.23,.23],[.2,.25,.25,.25],[.34,.22,.22,.22],[.38,.15,.15,.15],[.385,.06,.06,.06]],0,.01,0,{n:28})},
    comoda:function(o){var w=o.w,d=o.d||.42;som3(w,d);caja('negro',w-.04,.6,d-.04,0,.1,0);frentes('roble',w-.02,.6,0,.1,d/2-.015,2,3,{v:0});caja('roble',w,.025,d,0,.7,0,.006);[-1,1].forEach(function(i){caja('roble',.02,.62,d,i*(w/2-.01),.1,0);cil('negro',.014,.012,.1,i*(w/2-.08),0,d/2-.07)});libros(0,.725,0,3);florero('ceramica',-w*.33,.725,0,1.1,1);anillos('mimbre',[[0,.09,.09,.09],[.04,.13,.13,.13],[.035,.12,.12,.12],[.01,.08,.08,.08]],w*.32,.725,.02,{n:20})},
    inodoro:function(){som3(.36,.6,0,.02);anillos('losa',[[0,.115,.17,.24,2.6],[.1,.115,.17,.24,2.6],[.24,.15,.23,.24,2.4],[.35,.182,.3,.24,2.3],[.39,.186,.31,.24,2.3]],0,0,0);anillos('losa',[[.396,.186,.312,.2,2.3],[.425,.19,.316,.2,2.3],[.438,.18,.3,.19,2.3],[.442,.09,.15,.1]],0,0,0);caja('losa',.37,.34,.17,0,.38,-.245,.035);caja('losa',.39,.035,.185,0,.72,-.245,.014);cil('acero',.022,.022,.008,0,.755,-.245)},
    bidet:function(){som3(.36,.54,0,.02);anillos('losa',[[0,.11,.16,.22,2.6],[.12,.11,.16,.22,2.6],[.28,.16,.25,.24,2.4],[.37,.183,.29,.26,2.4],[.395,.183,.29,.26,2.4],[.4,.172,.278,.25,2.4],[.39,.15,.25,.14,2.2],[.33,.13,.21,.11],[.27,.06,.1,.06]],0,0,0);entra(0,.395,-.19);canilla('acero',.1,.11);sale();cil('acero',.018,.018,.004,0,.272,.02)},
    vanitory:function(o){var w=o.w,d=o.d||.5;som3(w,d,0,0,.008,.6);if(o.t==='negro'){caja('granito',w,.09,d,0,.76,0,.004);caja('negro',w*.6,.03,d*.8,0,.4,-.04);anillos('negro',[[0,.11,.11,.11],[.02,.15,.15,.15],[.11,.19,.19,.19],[.125,.188,.188,.188],[.11,.17,.17,.17],[.03,.12,.12,.12]],0,.85,.02,{n:30});entra(-.24,.85,-.1,60);canilla('acero',.27,.15);sale();caja('lino',.2,.05,.3,w*.34,.85,0,.02);return}
      caja('beige',w-.02,.4,d-.03,0,.34,-.01);[-1,1].forEach(function(i){caja('beige',.02,.49,d-.03,i*(w/2-.02),.34,-.01)});frentes('beige',w-.02,.48,0,.34,d/2-.022,1,2);caja('negro',w-.04,.012,.02,0,.574,d/2-.018);mesada(w,d,.83,0,0,[o.bx||0,.02,.46,.3]);bacha('negro',.46,.3,o.bx||0,.865,.02,.11);entra(o.bx||0,.87,-.18);canilla('acero',.17,.14);sale();cil('ceramica',.03,.03,.12,(o.bx||0)+.31,.87,-.08);cil('negro',.006,.006,.05,(o.bx||0)+.31,.99,-.08);if(w>1.1){caja('lino',.22,.05,.3,-w*.36,.87,0,.022);caja('salvia',.22,.05,.3,-w*.36,.92,0,.022)}},
    alfombrita:function(o){caja('lino',o.w,.016,o.d,0,.003,0,.007)},
    vidrioducha:function(o){caja('vidrio',o.w,1.03,.012,0,.02,0,0,{l:1});caja('negro',o.w,.02,.022,0,0,0);caja('negro',.014,1.04,.02,-o.w/2,0,0)},
    rejilla:function(o){caja('acero',o.w||.5,.006,.06,0,.003,0);},
    lavarropas:function(){som3(.52,.56);caja('blanco',.5,.84,.56,0,.02,0,.02);mete('acero',new T.TorusGeometry(.16,.018,10,34),0,.45,.285);mete('vidrion',new T.SphereGeometry(.15,22,10,0,6.284,0,1.1),0,.45,.2,PI/2);caja('grafito',.46,.07,.006,0,.76,.28);cil('acero',.02,.02,.02,.16,.785,.29,{rx:PI/2})},
    parrilla:function(o){var w=o.w,d=o.d;caja('pared',.09,1.05,d,-w/2+.045,0,0);caja('pared',.09,1.05,d,w/2-.045,0,0);caja('pared',w,1.05,.06,0,0,-d/2+.03);caja('pared',w,.12,d,0,.68,0,.004);caja('ladrillo',w-.18,.02,d-.08,0,.8,.0);caja('ladrillo',w-.18,.25,.03,0,.8,-d/2+.075);[-1,1].forEach(function(i){caja('ladrillo',.03,.25,d-.1,i*(w/2-.105),.8,0)});
      for(var i=0;i<16;i++)caja('acero',.008,.008,d*.62,-w*.02+(-.5+i/15)*w*.5,.9,.02);[-1,1].forEach(function(j){caja('acero',w*.5+.02,.012,.012,-w*.02,.892,.02+j*d*.31);[-1,1].forEach(function(i){caja('negro',.012,.08,.012,-w*.02+i*w*.25,.82,.02+j*d*.29)})});
      for(i=0;i<9;i++)caja('nogal',.05+az()*.03,.05,.3+az()*.15,-w*.24+(i%5)*.13,.02+Math.floor(i/5)*.055,.02,.02,{ry:az()*.2-.1,c:.8})},
    lavadero:function(o){var w=o.w,d=o.d;caja('negro',w,.68,d-.06,0,.04,-.03);caja('negro',w,.84,.02,0,.04,d/2-.05);for(var i=0;i<11;i++)caja('grafito',w-.03,.052,.02,0,.08+i*.068,d/2-.03,.004,{rx:.35});mesada(w,d,.88,0,0,[0,0,.4,.36]);bacha('acero',.4,.36,0,.915,0,.18);entra(0,.92,-d/2+.1);canilla('acero',.24,.17);sale()},
    corrediza:function(o){var w=o.w,h=1.05;caja('negro',w,.045,.15,0,0,0);[-1,1].forEach(function(i){caja('negro',.055,h,.15,i*(w/2-.027),0,0);var x=i*w/4,z=i*.034;caja('negro',.05,h,.04,x-w/4+.05+(i>0?-.03:0),0,z);caja('negro',.05,h,.04,x+w/4-.05+(i<0?.03:0),0,z);caja('negro',w/2-.05,.07,.04,x,.03,z);caja('vidrio',w/2-.1,h-.1,.01,x,.1,z,0,{l:1})})},
    ventana:function(o){var w=o.w,b=o.b===undefined?.86:o.b,e=o.e||.2;caja('pared',w,b,e,0,0,0);caja('negro',w,.05,e+.05,0,b,0);[-1,1].forEach(function(i){caja('negro',.05,1.05-b,e+.05,i*(w/2-.025),b,0)});caja('negro',.05,1.05-b,.05,0,b,0);caja('vidrio',w-.08,1-b,.01,0,b+.05,0,0,{l:1})},
    hoja:function(o){var w=o.w,m=o.m||'blanco';caja(m,w,1.045,.04,w/2,.005,0,.004);if(o.b)caja('acero',.02,.7,.03,w-.1,.25,.045,.006);else[-1,1].forEach(function(i){caja('negro',.12,.016,.016,w-.11,.98,i*.045,.005);cil('negro',.022,.022,.02,w-.06,.978,i*.03,{rx:PI/2})})},
    macizo:function(o){caja(o.m||'pared',o.w,o.h||1.05,o.d,0,o.y||0,0,o.r||0,o)},
    escalera:function(o){var p=o.l/o.n;for(var i=0;i<o.n;i++){caja('roble',o.w,o.a*(i+1)-.02,p,0,0,o.l/2-p*(i+.5),0,{v:0,c:.86});caja('roble',o.w,.02,p+.02,0,o.a*(i+1)-.02,o.l/2-p*(i+.5)+.01,.004,{v:0})}},
    reposera:function(){som3(.72,.76);[-1,1].forEach(function(i){cil('roble',.022,.018,.56,i*.34,0,.32,{rx:-.05});cil('roble',.022,.018,.5,i*.34,0,-.34,{rx:.12});caja('roble',.06,.025,.8,i*.34,.545,-.02,.01);caja('roble',.03,.05,.7,i*.34,.27,0,.008)});caja('roble',.68,.05,.03,0,.27,.33);
      caja('lino',.6,.14,.64,0,.31,.03,.05);caja('lino',.6,.13,.5,0,.4,-.31,.05,{rx:-1.25+PI/2-.62+.62});almo('salvia',.4,.13,.3,0,.47,-.2,1.05,0,0)},
    mesita:function(){som3(.62,.62);cil('mimbre',.2,.26,.36,0,.01,0,{n:28});anillos('mimbre',[[0,.3,.3,.3],[.015,.33,.33,.33],[.04,.33,.33,.33],[.05,.31,.31,.31]],0,.37,0,{n:36});caja('roble',.34,.014,.24,0,.42,0,.006);[[-.08,.03],[.07,-.04]].forEach(function(q){anillos('ceramica',[[0,.025,.025,.025],[.06,.038,.038,.038],[.055,.032,.032,.032],[.045,.03,.03,.03]],q[0],.434,q[1],{n:16})});florero('ceramica',.02,.434,.06,.55,1)},
    planta:function(o){var e=o.e||1;som3(.5*e,.5*e);anillos('barro',[[0,.17,.17,.17],[.02,.19,.19,.19],[.3,.25,.25,.25],[.36,.26,.26,.26],[.365,.23,.23,.23],[.32,.225,.225,.225]].map(function(q){return q.map(function(v){return v*e})}),0,0,0,{n:28});cil('tierra',.225*e,.225*e,.01,0,.31*e,0,{n:24});
      if(o.t==='olivo'){for(var i=0;i<7;i++){var a=i*.9;tubo('nogal',[[0,0,0],[Math.sin(a)*.06,.18*e,Math.cos(a)*.06],[Math.sin(a)*.24*e,.45*e,Math.cos(a)*.24*e]],.009,0,.3*e,0)}hojas('oliva',330,.46*e,.62*e,.1*e,.026*e,.42*e,.7)}
      else hojas('hoja',150,.42*e,.42*e,.27*e,.15*e,.32*e,.85)},
    auto:function(o){som3(1.75,4.5,0,0,.01,1);var i,j,l1={l:1};
      tramo('pintura',[[-2.29,.62,.84,.34,4],[-2.25,.76,.93,.27,4],[-2.1,.86,.985,.22,4],[-1.75,.9,1.0,.2,4.4],[-1.2,.915,.975,.19,4.6],[-.4,.92,.95,.19,4.6],[.5,.92,.93,.19,4.6],[1,.915,.9,.19,4.6],[1.5,.905,.845,.19,4.4],[1.9,.88,.785,.2,4],[2.12,.82,.72,.22,3.8],[2.24,.72,.645,.26,3.6],[2.29,.58,.58,.32,3.4]],l1);
      /* vidrios y techo */
      tramo('vidrion',[[-1.72,.68,1.0,.8,3],[-1.5,.76,1.1,.8,3,.1],[-1.05,.8,1.31,.8,3,.2],[-.7,.81,1.405,.8,3,.24],[-.2,.815,1.435,.8,3,.25],[.2,.815,1.42,.8,3,.24],[.55,.81,1.33,.8,3,.2],[.95,.79,1.1,.8,3,.1],[1.24,.72,.91,.8,3]],l1);
      tramo('pintura',[[-1.0,.5,1.342,1.29,3],[-.72,.555,1.418,1.33,3.2],[-.2,.575,1.449,1.35,3.2],[.2,.565,1.434,1.34,3.2],[.46,.52,1.372,1.3,3]],l1);
      [-1,1].forEach(function(s){tubo('pintura',[[s*.52,1.355,.45],[s*.62,1.2,.75],[s*.72,1.0,1.06],[s*.77,.9,1.2]],.024);tubo('pintura',[[s*.51,1.33,-.98],[s*.6,1.2,-1.25],[s*.68,1.06,-1.55],[s*.7,.98,-1.72]],.045);tubo('negro',[[s*.6,1.36,-.22],[s*.72,1.17,-.24],[s*.825,.95,-.25]],.022);
        /* ruedas */
        [1.4,-1.42].forEach(function(z){cil('negro',.325,.325,.2,s*.835,.225,z,{n:34,rz:PI/2});cil('negro',.375,.375,.02,s*.905,.35,z,{n:34,rz:PI/2,l:1});cil('negro',.325,.325,.03,s*.925,.31,z,{n:34,rz:PI/2});cil('acero',.225,.225,.012,s*.945,.319,z,{n:30,rz:PI/2});cil('negro',.19,.19,.01,s*.95,.32,z,{n:30,rz:PI/2});for(j=0;j<5;j++)caja('acero',.012,.4,.045,s*.955,.125,z,.004,{rx:j*PI/5});cil('acero',.045,.045,.014,s*.957,.318,z,{n:16,rz:PI/2})});
        /* espejos, manijas, luces, zócalo */
        anillos('pintura',[[0,.06,.045,.06],[.03,.1,.055,.075],[.09,.1,.055,.075],[.12,.06,.03,.05]],s*.98,.9,.86,{n:18,l:1});caja('negro',.012,.012,2.5,s*.915,.915,-.2,.004);[-.05,-1.0].forEach(function(z){caja('acero',.02,.022,.17,s*.918,.78,z,.008)});caja('negro',.02,.05,2.3,s*.905,.2,0,.008);
        caja('faro',.34,.05,.07,s*.56,.625,2.165,.02,{ry:s*.36});caja('rojo',.42,.09,.08,s*.6,.79,-2.21,.025,{ry:-s*.28})});
      caja('negro',.8,.15,.05,0,.4,2.25,.02);caja('negro',1.1,.07,.05,0,.27,2.22,.02);caja('blanco',.36,.1,.012,0,.4,2.29,.004);caja('blanco',.36,.1,.012,0,.56,-2.295,.004);caja('negro',1.1,.1,.05,0,.27,-2.22,.02)}
  };
  return {
    pon:function(t,x,z,g,o){if(!P[t])throw new Error('mueble desconocido: '+t);cambio=(o&&o.x)||{};entra(x,(o&&o.y0)||0,z,g||0);P[t](o||{});sale();cambio={}},
    tono:function(t){casa=t||{}},tipos:Object.keys(P),materiales:Object.keys(X),
    arma:function(gr){var ms=[];Object.keys(bol).forEach(function(n){var b=bol[n],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.t,2));g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));g.setIndex(b.p.length/3>65535?new T.Uint32BufferAttribute(b.i,1):new T.Uint16BufferAttribute(b.i,1));
      var m=X[n].clone();m.userData=X[n].userData;var q=new T.Mesh(g,m);q.castShadow=!m.userData.sin;q.receiveShadow=n!=='sombra';q.renderOrder=n==='sombra'?1:n==='vidrio'?3:0;gr.add(q);ms.push(m)});bol={};return ms},
    vertices:function(){return Object.keys(bol).reduce(function(a,n){return a+bol[n].p.length/3},0)}
  };
};
})(window);
