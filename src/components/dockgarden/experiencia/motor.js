/* eslint-disable */
// @ts-nocheck
// Motor de la experiencia de Dock Garden: maqueta con pisos tocables (Torre 2),
// plano real por piso, ficha de la unidad y galeria por tipologia. Es el script
// de la pagina de prueba que aprobo David (25-nov-2026), portado tal cual; solo
// cambian las rutas, la limpieza al salir y que precio y estado de cada unidad
// llegan en vivo de Brickfy (script #dgxVivo que escribe la pagina).
// 1-dic-2026: cada unidad se abre como en Galinda: escena con Girar 360° (three.js
// r128, se baja recien al usarlo), Amoblado y Plano, y lupa para agrandar el plano.
// MOD = paredes de cada tipologia sacadas del plano de VERS (scratchpad p3d/mk3d.py).
export function iniciar(){

var $=function(i){return document.getElementById(i)},NS='http://www.w3.org/2000/svg';
var TEL=($('dgxVivo')&&$('dgxVivo').dataset.tel)||'5493413340916';
function wa(t){return 'https://wa.me/'+TEL+'?text='+encodeURIComponent(t)}
function usd(n){return 'USD '+n.toLocaleString('es-AR')}
var quieto=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var ac=new AbortController(),sg=ac.signal,obs=[];
var P='/images/dockgarden/x/p/',THREE_URL='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

/* portada: primero la imagen; el video del dron entra con la pagina ya cargada
   y no se baja si el celular pide ahorrar datos o la conexion es lenta */
var vp=$('dgxVid'),muerto=false,red=navigator.connection||{},lenta=red.saveData||/(^|-)2g|3g/.test(red.effectiveType||'');
function alVer(){vp.classList.add('va')}
function arrancaVideo(){if(muerto||!vp)return;vp.src='/images/dockgarden/x/'+(vp.clientHeight>vp.clientWidth?'portada-m.mp4':'portada.mp4');var pp=vp.play();if(pp&&pp.catch)pp.catch(function(){})}
function alCargar(){setTimeout(arrancaVideo,400)}
if(vp&&!quieto&&!lenta){vp.addEventListener('playing',alVer);if(document.readyState==='complete')alCargar();else window.addEventListener('load',alCargar,{once:true})}

var BANDAS={"t2":{"dx":[[1984,872],[2673,1148],[2854,1050],[2854,1110],[2673,1208],[1984,932]],"3":[[1984,932],[2673,1208],[2854,1110],[2854,1170],[2673,1268],[1984,992]],"2":[[1984,992],[2673,1268],[2854,1170],[2854,1228],[2673,1326],[1984,1050]],"1":[[1984,1050],[2673,1326],[2854,1228],[2854,1284],[2673,1382],[1984,1106]],"pb":[[1984,1106],[2673,1382],[2854,1284],[2854,1339],[2673,1437],[1984,1161]]}};
var NIV=[{k:'pb',n:0,t:'Planta baja',s:'Paseo comercial'},{k:'1',n:1,t:'Piso 1'},{k:'2',n:2,t:'Piso 2'},{k:'3',n:3,t:'Piso 3'},{k:'dx',n:4,t:'Dúplex',s:'Pisos 4 y 5'}];
var TIP={'1d':'1 dormitorio','2d':'2 dormitorios','3d':'3 dormitorios',duplex:'Dúplex de 3 dormitorios'};
var P3=[[2620,186],[3210,186],[3210,796],[3336,796],[3336,1152],[3210,1152],[3210,1180],[2610,1180],[2610,890],[2720,890],[2720,448],[2620,448]];
var PC=[[1822,176],[1822,577],[1866,578],[1866,692],[2169,692],[2170,575],[2461,577],[2463,595],[2593,594],[2593,176]];
var CD='Cochera doble',DP='Departamento';
var U=[
 {id:'2-1-1',c:'01.01',p:1,t:'3d',pol:[[78,176],[78,618],[225,619],[225,1208],[864,1208],[863,908],[754,907],[756,509],[863,508],[864,176]],et:[474,466],s:[[DP,'156,70'],[CD,'26,60']],tot:'183,30',$:340000,pref:1,e:'d',f:7268088},
 {id:'2-1-4',c:'01.04',p:1,t:'3d',pol:P3,et:[2976,919],s:[[DP,'156,70'],[CD,'23,30']],tot:'180,00',$:365000,e:'d',f:900000589},
 {id:'2-1-6',c:'01.06',p:1,t:'1d',pol:[[1582,695],[1278,694],[1277,812],[1257,812],[1256,809],[987,809],[986,791],[856,791],[856,1211],[1625,1211],[1625,809],[1582,808]],et:[1240,1010],s:[[DP,'80,10'],['Cochera','13,80']],tot:'93,90',$:178000,e:'v'},
 {id:'2-2-3',c:'02.03',p:2,t:'2d',pol:PC,et:[2200,396],s:[[DP,'81,80'],['Cochera','13,80']],tot:'95,60',$:206000,e:'d',f:7407995},
 {id:'2-3-3',c:'03.03',p:3,t:'1d',pol:PC,et:[2200,396],s:[[DP,'80,10'],['Cochera','13,80']],tot:'93,90',$:197200,e:'d',f:900000591},
 {id:'2-3-4',c:'03.04',p:3,t:'3d',pol:P3,et:[2976,919],s:[[DP,'156,70'],[CD,'26,10']],tot:'182,80',$:397000,e:'d',f:900000590},
 {id:'2-4-1',c:'04.01',p:4,t:'duplex',pol:[[230,683],[230,1199],[1731,1199],[1731,798],[1724,797],[1724,683],[1286,683],[1285,798],[763,798],[762,683]],et:[980,990],s:[[DP,'127,20'],['Terrazas y balcón','92,60'],[CD,'26,10']],tot:'245,90',$:410000,e:'d',f:900000592},
 {id:'2-4-3',c:'04.03',p:4,t:'duplex',pol:[[1732,165],[1732,567],[1738,568],[1739,682],[2177,682],[2178,567],[2700,567],[2701,682],[3233,681],[3232,165]],et:[2480,400],s:[[DP,'127,20'],['Terrazas y balcón','92,60'],[CD,'26,10']],tot:'245,90',$:375000,pref:1,e:'d',f:7268078}
];
var vivo=null;try{vivo=JSON.parse(($('dgxVivo')||{}).textContent||'null')}catch(_){}
if(vivo){U.forEach(function(u){var v=vivo[u.id];if(!v){u.e='v';return}u.$=Number(v.p)||0;u.pref=v.pref?1:0;u.e=v.e})}
var TOURS={'1d':[['h83cT','Estar-comedor','1d-estar'],['h83cx','Dormitorio','1d-dormitorio']],'3d':[['h83XP','Estar-comedor','3d-estar'],['h83XG','Dormitorio','3d-dormitorio']],duplex:[['h83FW','Estar-comedor','duplex-estar'],['h83Fz','Dormitorio','duplex-dormitorio'],['h839P','Terraza con parrillero','duplex-terraza']]};
function urlTour(id){return 'https://kuula.co/share/'+id+'?logo=1&info=1&fs=1&vr=0&thumbs=1'}
var GAL={'1d':[['1d-living','Estar-comedor'],['1d-cocina','Cocina'],['1d-dormitorio','Dormitorio']],'3d':[['3d-punta-living','Estar'],['3d-punta-living-2','Estar al balcón'],['3d-punta-comedor','Comedor'],['3d-punta-cocina','Cocina'],['3d-punta-dormitorio','Dormitorio']],duplex:[['duplex-comedor','Estar-comedor'],['duplex-dormitorio','Dormitorio'],['duplex-terraza','Terraza con parrillero']],'2d':[['2-dormitorios','Plano de 2 dormitorios']]};

/* que imagenes usa cada unidad: tipologia (r = la misma girada 180°); los duplex tienen dos niveles */
var KA={'2-1-1':['a'],'2-1-4':['ar'],'2-3-4':['ar'],'2-2-3':['b'],'2-3-3':['c'],'2-1-6':['cr'],'2-4-1':['d','e'],'2-4-3':['dr','er']};
var MOD={"a":{"w":1104,"h":1472,"mpp":0.01274,"bb":[82.0,106.5,1025.0,1342.0],"rects":[[846,108,60,3],[963,108,60,3],[84,108,354,9],[609,108,60,12],[960,111,63,9],[843,111,63,9],[339,117,9,3],[84,117,42,3],[234,117,9,3],[132,117,3,3],[162,117,12,3],[246,117,72,3],[357,117,3,3],[363,117,75,3],[327,117,9,3],[186,117,3,3],[210,117,6,3],[99,120,6,3],[84,120,12,3],[846,120,60,3],[963,120,60,6],[885,123,21,3],[657,120,12,12],[609,120,15,12],[84,123,15,9],[846,123,12,9],[885,126,9,6],[303,120,15,18],[399,120,39,21],[609,132,60,9],[846,132,48,12],[303,138,18,6],[402,141,12,3],[612,141,57,3],[255,120,15,30],[84,132,12,18],[303,144,15,6],[84,150,15,6],[255,150,63,12],[84,156,12,36],[84,192,15,3],[84,195,12,6],[84,201,15,6],[84,207,12,3],[84,210,15,9],[84,219,12,9],[84,228,15,3],[84,231,12,3],[84,234,15,3],[1008,126,15,129],[882,144,12,114],[84,237,12,30],[84,267,15,15],[84,282,12,3],[84,285,15,3],[1011,255,12,48],[84,288,12,21],[84,309,15,6],[84,315,12,12],[84,327,15,9],[84,336,12,12],[84,348,15,6],[882,258,15,105],[1008,303,15,60],[882,363,18,6],[963,363,60,6],[960,369,63,3],[882,369,21,3],[963,372,3,3],[1008,372,15,60],[1008,432,18,12],[963,444,63,12],[726,444,6,24],[84,354,12,132],[963,456,15,33],[726,468,9,21],[84,486,15,12],[726,489,252,12],[837,501,141,3],[84,498,12,9],[882,504,12,3],[84,507,15,3],[84,510,12,9],[84,519,15,3],[84,522,12,3],[84,525,15,6],[84,531,12,18],[84,549,15,9],[888,570,6,3],[882,570,3,3],[726,570,15,3],[264,573,6,3],[879,573,15,6],[726,573,18,9],[801,573,21,9],[807,582,15,3],[84,558,12,30],[255,576,30,12],[84,588,15,3],[882,579,12,15],[810,585,12,12],[879,594,15,3],[84,591,12,9],[84,600,15,3],[810,597,84,12],[84,603,12,6],[84,609,15,3],[84,612,12,3],[255,588,12,33],[84,615,15,6],[165,618,6,3],[111,618,6,3],[174,618,3,3],[123,618,3,3],[276,588,9,36],[84,621,42,3],[183,621,12,3],[246,621,21,3],[228,621,15,3],[162,621,18,3],[129,621,6,3],[141,621,3,3],[207,621,3,3],[213,621,12,3],[150,621,9,3],[84,624,201,12],[258,690,15,3],[726,582,15,123],[855,609,15,96],[258,693,36,12],[726,705,144,9],[258,705,12,33],[282,705,12,33],[726,714,15,27],[258,738,36,6],[720,741,21,6],[645,741,18,12],[258,744,168,9],[723,747,18,6],[363,753,63,3],[264,753,6,3],[645,753,15,3],[855,714,15,48],[645,756,12,12],[414,756,12,15],[429,768,228,3],[855,762,42,15],[414,771,243,9],[414,780,9,117],[726,753,15,147],[882,777,15,123],[648,780,9,120],[414,897,12,3],[726,900,72,6],[534,900,123,9],[855,900,42,9],[414,900,63,9],[726,906,75,3],[543,909,9,3],[258,924,39,15],[882,909,15,66],[282,939,15,36],[258,939,12,36],[546,972,6,3],[876,975,147,3],[855,975,15,3],[780,975,9,3],[414,909,9,72],[414,981,12,3],[540,975,18,12],[258,975,39,12],[855,978,168,9],[618,978,177,9],[363,984,102,3],[624,987,9,9],[540,987,12,12],[861,987,9,51],[624,996,6,45],[864,1038,3,3],[258,1044,27,12],[276,1056,9,3],[279,1059,6,12],[258,1056,9,36],[276,1071,9,24],[258,1092,12,3],[258,1095,27,9],[543,999,9,108],[261,1104,12,3],[1011,987,12,210],[1011,1197,15,3],[1011,1200,12,3],[1011,1203,15,3],[1011,1206,12,36],[258,1278,36,15],[282,1293,12,3],[780,987,9,315],[1011,1242,15,60],[285,1296,9,6],[963,1302,63,12],[729,1302,60,12],[285,1302,30,12],[963,1314,12,9],[777,1314,12,9],[258,1293,15,33],[729,1314,12,12],[303,1314,12,12],[1011,1314,15,12],[963,1323,15,3],[774,1323,15,3],[543,1107,12,222],[540,1329,15,6],[963,1326,63,12],[729,1326,60,15],[258,1326,57,15],[543,1335,12,6],[963,1338,60,3]],"alt":1},"ar":{"w":1104,"h":1472,"mpp":0.01274,"bb":[79.0,130.0,1022.0,1365.5],"rects":[[81,129,60,3],[549,129,12,6],[549,135,15,6],[315,129,60,15],[789,129,57,15],[78,132,63,12],[315,144,15,3],[126,144,15,3],[789,144,12,12],[363,144,12,12],[78,144,15,12],[315,147,12,9],[129,147,12,9],[789,156,30,12],[315,156,60,12],[78,156,63,12],[810,168,9,6],[831,144,15,33],[810,174,12,3],[810,177,36,15],[78,168,15,60],[81,228,12,36],[78,264,15,3],[81,267,12,3],[78,270,15,3],[549,141,12,222],[831,363,12,3],[819,366,27,9],[834,375,12,3],[819,375,9,24],[819,399,6,12],[837,378,9,36],[819,411,9,3],[819,414,27,12],[237,429,3,3],[552,363,9,108],[474,429,6,45],[315,168,9,315],[81,273,12,210],[234,432,9,51],[552,471,12,12],[471,474,9,9],[639,483,102,3],[678,486,12,3],[309,483,177,9],[81,483,168,9],[807,483,39,12],[546,483,18,12],[81,492,147,3],[234,492,15,3],[315,492,9,3],[552,495,6,3],[807,495,15,36],[834,495,12,36],[807,531,39,15],[681,489,9,72],[207,495,15,66],[552,558,9,3],[303,561,75,3],[447,561,123,9],[627,561,63,9],[207,561,42,9],[306,564,72,6],[678,570,12,3],[447,570,9,120],[681,573,9,117],[207,570,15,123],[447,690,243,9],[447,699,228,3],[207,693,42,15],[678,699,12,15],[447,702,12,12],[363,570,15,147],[444,714,15,3],[834,714,6,3],[678,714,63,3],[363,717,18,6],[678,717,168,9],[441,717,18,12],[363,723,21,6],[810,726,36,6],[234,708,15,48],[363,729,15,27],[810,732,12,33],[834,732,12,33],[234,756,144,9],[810,765,36,12],[831,777,15,3],[819,834,201,12],[879,846,12,3],[837,846,21,3],[978,846,42,3],[894,846,3,3],[960,846,3,3],[924,846,18,3],[861,846,15,3],[945,846,9,3],[969,846,6,3],[909,846,12,3],[933,849,6,3],[978,849,3,3],[987,849,6,3],[927,849,3,3],[1005,849,15,6],[1008,855,12,3],[234,765,15,96],[1005,858,15,3],[1008,861,12,6],[1005,867,15,3],[210,861,84,12],[210,873,15,3],[1008,870,12,9],[819,846,9,36],[837,849,12,33],[1005,879,15,3],[282,873,12,12],[363,765,15,123],[282,885,15,3],[210,876,12,15],[819,882,30,12],[360,888,18,9],[282,888,21,9],[210,891,15,6],[834,894,6,3],[363,897,15,3],[210,897,6,3],[219,897,3,3],[1008,882,12,30],[1005,912,15,9],[1008,921,12,18],[1005,939,15,6],[1008,945,12,3],[1005,948,15,3],[1008,951,12,9],[1005,960,15,3],[210,963,12,3],[126,966,141,3],[1008,963,12,9],[126,969,252,12],[1005,972,15,12],[369,981,9,21],[126,981,15,33],[372,1002,6,24],[78,1014,63,12],[78,1026,18,12],[81,1038,15,60],[138,1095,3,3],[81,1098,63,3],[201,1098,21,3],[81,1101,60,6],[204,1101,18,6],[1008,984,12,132],[1005,1116,15,6],[1008,1122,12,12],[1005,1134,15,9],[1008,1143,12,12],[1005,1155,15,6],[81,1107,15,60],[1008,1161,12,21],[1005,1182,15,3],[1008,1185,12,3],[1005,1188,15,15],[207,1107,15,105],[81,1167,12,48],[1008,1203,12,30],[1005,1233,15,3],[1008,1236,12,3],[1005,1239,15,3],[1008,1242,12,9],[1005,1251,15,9],[1008,1260,12,3],[1005,1263,15,6],[1008,1269,12,6],[1005,1275,15,3],[1008,1278,12,36],[786,1308,63,12],[1005,1314,15,6],[210,1212,12,114],[786,1320,15,6],[435,1326,57,3],[690,1326,12,3],[783,1326,18,6],[1008,1320,12,18],[210,1326,48,12],[435,1329,60,9],[81,1215,15,129],[210,1338,9,6],[246,1338,12,9],[1005,1338,15,9],[198,1344,21,3],[834,1320,15,30],[666,1329,39,21],[786,1332,15,18],[480,1338,15,12],[435,1338,12,12],[81,1344,60,6],[999,1347,6,3],[1008,1347,12,3],[198,1347,60,3],[768,1350,9,3],[756,1350,9,3],[861,1350,9,3],[786,1350,72,3],[978,1350,42,3],[888,1350,6,3],[666,1350,75,3],[930,1350,12,3],[969,1350,3,3],[744,1350,3,3],[915,1350,3,3],[198,1350,63,9],[81,1350,63,9],[435,1350,60,12],[666,1353,354,9],[81,1359,60,3],[198,1359,60,3]],"alt":1},"b":{"w":1472,"h":1104,"mpp":0.00929,"bb":[96.5,131.5,1374.5,980.0],"rects":[[708,132,663,3],[450,132,21,6],[705,135,669,3],[708,138,666,6],[450,138,18,12],[774,144,600,6],[1140,150,12,3],[1206,150,3,3],[1155,150,12,3],[1266,150,12,3],[774,150,54,3],[1110,150,6,3],[1101,150,3,3],[1218,150,6,3],[1026,150,30,3],[1320,150,54,3],[993,150,15,3],[1287,150,9,3],[546,132,84,27],[222,132,84,30],[549,159,78,3],[708,144,12,27],[774,153,18,18],[96,132,48,51],[708,171,84,12],[1353,153,21,183],[774,183,18,156],[774,339,15,3],[708,342,81,9],[711,351,78,9],[711,360,12,225],[708,585,15,3],[705,588,18,15],[708,603,81,3],[711,606,78,6],[453,150,15,522],[1356,336,18,336],[711,612,6,60],[777,612,12,60],[456,672,12,6],[1353,672,21,6],[711,672,78,9],[96,183,21,588],[1362,678,12,93],[96,771,99,3],[456,771,12,3],[558,774,609,3],[555,777,615,3],[96,774,105,15],[276,774,198,15],[552,780,618,9],[375,789,15,3],[660,789,21,3],[1149,789,21,12],[1353,771,21,33],[1149,801,18,3],[1149,804,225,15],[1152,819,219,3],[375,792,12,168],[96,789,21,174],[660,792,18,171],[375,960,15,3],[96,963,582,15],[99,978,579,3]],"alt":1},"c":{"w":1472,"h":1104,"mpp":0.00929,"bb":[95.0,132.5,1376.0,977.5],"rects":[[99,132,45,3],[1359,132,12,3],[543,135,84,12],[222,135,84,12],[381,135,87,12],[543,147,18,3],[564,147,3,3],[579,147,48,3],[705,135,84,18],[453,147,15,6],[615,150,15,3],[708,153,81,3],[543,150,15,9],[708,156,9,3],[222,147,15,15],[291,147,15,15],[615,153,12,9],[708,159,57,3],[546,159,12,3],[705,162,60,3],[708,165,57,3],[381,147,18,24],[453,153,12,18],[96,135,51,42],[381,171,84,9],[96,177,48,3],[759,168,6,87],[450,180,15,75],[774,156,15,102],[756,255,9,3],[708,258,57,3],[771,258,18,3],[708,261,81,9],[771,270,18,3],[450,255,18,21],[453,276,15,9],[1353,135,18,153],[1353,288,21,33],[708,270,12,54],[450,285,18,39],[504,321,12,3],[774,273,15,57],[450,324,102,6],[1350,321,24,12],[627,330,3,3],[450,330,105,3],[705,324,15,12],[774,330,18,6],[450,333,180,3],[1353,333,21,3],[528,336,102,3],[774,336,15,9],[708,336,12,9],[450,336,18,21],[528,339,9,18],[624,339,6,21],[708,345,81,15],[450,357,87,9],[450,366,18,84],[96,180,18,372],[276,549,81,6],[96,552,93,3],[453,450,15,213],[351,555,6,108],[96,555,18,111],[447,663,21,12],[1356,336,18,342],[339,663,24,15],[450,675,18,3],[339,678,18,93],[96,666,21,108],[279,771,78,3],[615,774,555,12],[96,774,96,12],[273,774,264,15],[171,786,21,3],[615,786,63,3],[96,786,48,3],[705,786,465,6],[96,789,45,3],[1353,774,21,27],[1152,792,18,9],[1152,801,222,21],[1152,822,6,3],[660,789,15,174],[516,789,15,174],[171,789,18,174],[171,963,504,15]],"alt":1},"cr":{"w":1472,"h":1104,"mpp":0.00929,"bb":[96.0,126.5,1377.0,971.5],"rects":[[795,126,504,15],[312,279,6,3],[96,282,222,21],[300,303,18,9],[795,141,15,174],[939,141,15,174],[1281,141,18,174],[1329,312,45,3],[300,312,465,6],[792,315,63,3],[1278,315,21,3],[1326,315,48,3],[96,303,21,27],[933,315,264,15],[1278,318,96,12],[300,318,555,12],[1113,330,78,3],[1113,333,18,93],[1002,426,18,3],[1353,330,21,108],[1107,426,24,15],[1002,429,21,12],[1356,438,18,111],[1113,441,6,108],[1281,549,93,3],[1113,549,81,6],[1002,441,15,213],[1002,654,18,84],[933,738,87,9],[681,744,81,15],[840,744,6,21],[933,747,9,18],[96,426,18,342],[1002,747,18,21],[750,759,12,9],[681,759,15,9],[840,765,102,3],[96,768,21,3],[840,768,180,3],[678,768,18,6],[915,771,105,3],[840,771,3,3],[750,768,15,12],[918,774,102,6],[96,771,24,12],[954,780,12,3],[96,783,21,33],[1002,780,18,39],[1002,819,15,9],[681,774,15,57],[750,780,12,54],[681,831,18,3],[681,834,81,9],[705,843,57,3],[681,843,18,3],[1002,828,18,21],[705,846,9,3],[1356,552,18,372],[1005,849,15,75],[1326,924,48,3],[1005,924,84,9],[705,849,6,87],[705,936,57,3],[705,939,60,3],[705,942,57,3],[912,942,12,3],[681,846,15,102],[753,945,9,3],[1005,933,12,18],[843,942,12,9],[681,948,81,3],[912,945,15,9],[840,951,15,3],[1071,933,18,24],[1233,942,15,15],[1164,942,15,15],[1002,951,15,6],[843,954,48,3],[909,954,18,3],[903,954,3,3],[99,816,18,153],[1323,927,51,42],[681,951,84,18],[843,957,84,12],[1002,957,87,12],[1164,957,84,12],[99,969,12,3],[1326,969,45,3]],"alt":1},"d":{"w":1536,"h":864,"mpp":0.01732,"bb":[105.5,188.0,1434.0,646.0],"rects":[[105,189,471,12],[1032,195,393,12],[1209,207,9,3],[207,201,15,60],[567,201,9,69],[564,270,12,3],[207,261,72,18],[1416,207,9,75],[207,279,15,3],[567,273,9,12],[1416,282,12,3],[663,279,117,9],[564,285,12,6],[1416,285,18,6],[663,288,12,3],[1032,207,12,87],[1209,255,9,39],[735,288,45,6],[564,291,111,3],[1206,294,12,3],[735,294,309,3],[1095,294,12,3],[567,294,108,6],[1365,291,69,12],[735,297,483,6],[564,300,111,3],[771,303,444,3],[1368,303,66,3],[774,351,6,3],[1170,354,9,3],[771,354,12,3],[1167,357,48,6],[987,357,132,6],[771,357,21,6],[831,357,111,6],[876,363,9,3],[861,363,12,3],[1167,363,3,3],[771,363,12,78],[861,366,9,111],[825,477,45,9],[774,441,9,78],[1422,306,12,228],[1206,363,9,171],[825,486,9,48],[771,519,12,15],[1146,534,117,3],[990,363,12,183],[726,534,144,12],[1146,537,120,9],[1419,534,15,15],[993,546,6,3],[729,546,141,3],[1146,546,117,3],[105,201,15,432],[1422,549,12,84],[105,633,1329,12]],"alt":1},"dr":{"w":1536,"h":864,"mpp":0.01732,"bb":[102.0,218.0,1430.5,676.0],"rects":[[102,219,1329,12],[102,231,12,84],[273,315,117,3],[537,315,6,3],[666,315,141,3],[270,318,120,9],[102,315,15,15],[666,318,144,12],[273,327,117,3],[753,330,12,15],[702,330,9,48],[666,378,45,9],[753,345,9,78],[666,387,9,111],[534,318,12,183],[321,330,9,171],[753,423,12,78],[663,498,12,3],[366,498,3,3],[651,498,9,3],[744,501,21,6],[594,501,111,6],[321,501,48,6],[417,501,132,6],[357,507,9,3],[753,507,12,3],[756,510,6,3],[102,330,12,228],[102,558,66,3],[321,558,444,3],[861,561,111,3],[318,561,483,6],[861,564,108,6],[318,567,12,3],[492,567,309,3],[429,567,12,3],[102,561,69,12],[861,570,111,3],[756,570,45,6],[861,573,12,3],[960,573,12,6],[102,573,18,6],[108,579,12,3],[756,576,117,9],[1314,582,15,3],[960,579,9,12],[960,591,12,3],[1257,585,72,18],[318,570,9,39],[492,570,12,87],[111,582,9,75],[318,654,9,3],[1416,231,15,432],[960,594,9,69],[1314,603,15,60],[111,657,393,12],[960,663,471,12]],"alt":1},"e":{"w":1536,"h":1024,"mpp":0.00725,"bb":[126.5,67.0,1409.0,915.5],"rects":[[306,69,3,9],[1107,75,15,3],[1095,75,6,3],[930,75,6,3],[942,75,21,3],[126,69,42,12],[306,78,930,3],[303,81,933,3],[300,84,936,3],[126,81,45,9],[285,87,951,3],[324,90,495,3],[327,93,9,3],[324,96,12,3],[984,90,18,90],[987,180,15,3],[993,183,6,3],[159,90,12,102],[801,93,18,117],[309,207,27,3],[306,210,513,18],[567,228,168,3],[159,192,15,51],[801,228,18,75],[978,276,3,27],[984,300,18,3],[1218,90,18,216],[801,303,63,3],[978,303,114,3],[978,306,117,6],[720,231,15,84],[1215,306,21,9],[801,306,66,9],[975,312,120,3],[1218,315,18,3],[306,228,12,96],[720,315,372,15],[1218,318,192,12],[306,324,15,6],[1377,330,9,3],[1389,330,21,6],[1380,333,6,3],[1386,336,24,6],[1389,342,21,120],[1386,462,24,3],[126,90,21,381],[159,243,12,228],[1383,465,27,6],[126,471,45,27],[1371,471,39,27],[1392,498,18,387],[126,498,18,387],[126,885,39,9],[1371,885,39,9],[1368,894,42,3],[126,894,42,6],[1371,897,39,15],[126,900,39,12],[129,912,36,3],[1371,912,36,3]],"alt":1},"er":{"w":1536,"h":1024,"mpp":0.00725,"bb":[127.0,108.5,1409.5,957.0],"rects":[[129,108,36,3],[1371,108,36,3],[1371,111,39,12],[126,111,39,15],[1368,123,42,6],[126,126,42,3],[126,129,39,9],[1371,129,39,9],[1392,138,18,387],[126,138,18,387],[1365,525,45,27],[126,525,39,27],[126,552,27,6],[126,558,24,3],[126,561,21,120],[126,681,24,6],[150,687,6,3],[126,687,21,6],[150,690,9,3],[1215,693,15,6],[126,693,192,12],[444,693,372,15],[300,705,18,3],[441,708,120,3],[300,708,21,9],[669,708,66,9],[441,711,117,6],[444,717,114,3],[672,717,63,3],[534,720,18,3],[555,720,3,27],[1365,552,12,228],[801,708,15,84],[1218,699,12,96],[717,720,18,75],[801,792,168,3],[717,795,513,18],[1200,813,27,3],[1362,780,15,51],[537,837,6,3],[534,840,15,3],[1200,924,12,3],[717,813,18,117],[1200,927,9,3],[1389,552,21,381],[300,717,18,216],[1365,831,12,102],[534,843,18,90],[717,930,495,3],[300,933,951,3],[300,936,936,3],[1365,933,45,9],[300,939,933,3],[300,942,930,3],[573,945,21,3],[600,945,6,3],[414,945,15,3],[435,945,6,3],[1368,942,42,12],[1227,945,3,9]],"alt":1}};
var torre=2,piso=-1,uSel=null,tocado=false,niv=0,en3d=true,giro=false,visto3d=false,sin3d=false;
var escena=$('escena'),imgU=$('imgU');
var msgBase='Hola, estoy viendo Dock Garden y quiero consultar.';
function ponerWa(t){$('fija').href=wa(t);$('uWa').href=wa(t)}
ponerWa(msgBase);$('cierreWa').href=wa(msgBase);

/* maqueta: franjas por piso en las cuatro torres */
var g=$('bandas');g.innerHTML='';$('pisos').innerHTML='';$('tabs').innerHTML='';
Object.keys(BANDAS).forEach(function(tk){var tn=+tk.slice(1);NIV.forEach(function(nv){
  var e=document.createElementNS(NS,'polygon');e.setAttribute('class','f');e.setAttribute('points',BANDAS[tk][nv.k].map(function(q){return q.join(',')}).join(' '));
  e.dataset.t=tn;e.dataset.n=nv.n;e.addEventListener('click',function(){tocado=true;elegir(tn,nv.n,true)});e.addEventListener('pointerenter',function(ev){if(ev.pointerType==='mouse')nota(tk,nv)},{signal:sg});g.appendChild(e)})});
var TN={},gt=$('torresN');
Object.keys(TN).forEach(function(k){var t=document.createElementNS(NS,'text');t.setAttribute('class','torre-n');t.setAttribute('x',TN[k][0]);t.setAttribute('y',TN[k][1]);t.setAttribute('text-anchor','middle');t.textContent='TORRE '+k;gt.appendChild(t)});
function luz(t,n,cls){[].forEach.call(g.children,function(e){e.classList.toggle(cls,+e.dataset.t===t&&+e.dataset.n===n)})}

/* en el celu, la maqueta se acerca a la Torre 2 para que cada piso se pueda tocar con el dedo */
var mq=window.matchMedia('(max-width:640px)');
function encuadre(){var c=mq.matches;$('axo').setAttribute('viewBox',c?'1790 640 1260 960':'0 -300 3840 2700');$('rot').style.display=$('calles').style.display=c?'none':''}
encuadre();if(mq.addEventListener)mq.addEventListener('change',encuadre);

/* con el mouse, cada piso cuenta que tiene antes del clic: cuantas en venta y desde cuanto */
function nota(tk,nv){var el=$('axoNota');if(mq.matches)return;
  var ds=U.filter(function(u){return u.p===nv.n&&u.e==='d'}),ps=ds.map(function(u){return u.$}).filter(function(p){return p>0});
  var x=nv.n===0?'Paseo comercial':(ds.length?ds.length+' en venta'+(ps.length?' · desde '+usd(Math.min.apply(null,ps)):''):'Sin unidades en venta');
  el.textContent='';var b=document.createElement('b');b.textContent=nv.t;var s=document.createElement('span');s.textContent=x;el.appendChild(b);el.appendChild(s);
  var q=BANDAS[tk][nv.k];el.style.left=(q[2][0]/3840*100)+'%';el.style.top=(((q[2][1]+q[3][1])/2+300)/2700*$('axo').getBoundingClientRect().height)+'px';el.hidden=false;
  var caja=el.parentNode.clientWidth;el.classList.toggle('izq',q[2][0]/3840*caja+16+el.offsetWidth>caja-8);if(el.classList.contains('izq'))el.style.left=(q[0][0]/3840*100)+'%'}
g.addEventListener('pointerleave',function(){$('axoNota').hidden=true},{signal:sg});

/* botones de piso */
var disp=function(n){return U.filter(function(u){return u.p===n&&u.e==='d'}).length};
NIV.forEach(function(nv){var b=document.createElement('button');b.type='button';b.dataset.n=nv.n;b.setAttribute('aria-pressed','false');
  var d=nv.n===0?(nv.s):(disp(nv.n)?disp(nv.n)+(disp(nv.n)>1?' en venta':' en venta'):'Sin unidades en venta');
  b.innerHTML='<b>'+nv.t+'</b><small>'+(nv.n===0?'Locales':d)+'</small>';
  b.addEventListener('click',function(){tocado=true;elegir(2,nv.n,false)});$('pisos').appendChild(b)});

/* invitación: la Torre 2 entera late suave (todos los pisos a la vez) hasta que
   pasan el mouse o tocan; nunca hay un piso prendido solo por la animación */
var calmo=false;function calma(){calmo=true;g.classList.remove('invita')}
g.addEventListener('pointerenter',calma,{signal:sg});
var ob=null;if(!quieto){if('IntersectionObserver' in window){ob=new IntersectionObserver(function(en){if(en[0].isIntersecting){ob.disconnect();if(!tocado&&!calmo)g.classList.add('invita')}},{threshold:.4});ob.observe($('axo'));obs.push(ob)}else g.classList.add('invita')}

function elegir(t,n,desdeMaqueta){
  torre=t;piso=n;calma();$('axoNota').hidden=true;luz(t,n,'on');
  [].forEach.call($('pisos').children,function(b){b.setAttribute('aria-pressed',String(t===2&&+b.dataset.n===n))});
  var nv=NIV[n],nombre='Torre '+t+' · '+nv.t+(n===4?' (pisos 4 y 5)':'');
  $('axoEt').hidden=true;
  if(t!==2){mostrarCartel(nombre,'Hoy las unidades en venta están en la Torre 2. Por la Torre '+t+' consultanos y te contamos qué hay.','Hola, estoy viendo Dock Garden. Quiero consultar por la Torre '+t+', '+nv.t.toLowerCase()+'.');return}
  if(n===0){mostrarCartel('Planta baja: paseo comercial y cocheras','Locales a la calle sobre La República, frente al arroyo. Detrás, las cocheras de los departamentos.','Hola, estoy viendo Dock Garden y quiero consultar por los locales del paseo comercial.');return}
  if(!disp(n)&&!U.some(function(u){return u.p===n})){mostrarCartel(nombre,'En este piso no quedan unidades a la venta.',msgBase);return}
  $('cartel').hidden=true;$('zonaPlanta').hidden=false;
  $('pTit').textContent=nombre;$('plImg').setAttribute('href','/images/dockgarden/x/torre2-piso-'+n+'.webp');
  if(!window.THREE&&!document.getElementById('dgxThree')){var lk=document.createElement('link');lk.id='dgxThree';lk.rel='preload';lk.as='script';lk.href=THREE_URL;document.head.appendChild(lk)}
  dibujarPlanta(n);
  var lista=U.filter(function(u){return u.p===n}),prim=lista.filter(function(u){return u.e==='d'})[0]||lista[0];
  verUnidad(prim,false);
  if(desdeMaqueta||true){setTimeout(function(){$('pisos').scrollIntoView({behavior:quieto?'auto':'smooth',block:'start'})},60)}
}
function mostrarCartel(t,x,m){$('cFoto').hidden=!/^Planta baja/.test(t);$('zonaPlanta').hidden=true;$('cartel').hidden=false;$('cTit').textContent=t;$('cTxt').textContent=x;$('cWa').href=wa(m);ponerWa(m)}

function dibujarPlanta(n){
  var gp=$('plU');gp.innerHTML='';var enVenta=0;var ch=$('chips');ch.innerHTML='';
  U.filter(function(u){return u.p===n}).forEach(function(u){
    var e=document.createElementNS(NS,'polygon');e.setAttribute('points',u.pol.map(function(q){return q.join(',')}).join(' '));
    e.setAttribute('class','u '+(u.e==='d'?'disp':'vend'));e.dataset.id=u.id;if(u.e==='d')e.style.setProperty('--i',enVenta++);e.addEventListener('click',function(){verUnidad(u,true)});gp.appendChild(e);
    var t=document.createElementNS(NS,'text');t.setAttribute('x',u.et[0]);t.setAttribute('y',u.et[1]);t.setAttribute('text-anchor','middle');t.dataset.id=u.id;t.textContent=u.c;gp.appendChild(t);
    var b=document.createElement('button');b.type='button';b.dataset.id=u.id;b.setAttribute('aria-pressed','false');
    b.innerHTML='<small>'+(u.e==='d'?TIP[u.t].replace('Dúplex de 3 dormitorios','Dúplex'):(u.e==='r'?'Reservada':'Vendida'))+' · '+u.c+'</small><span>'+u.tot+' m²</span>';
    b.addEventListener('click',function(){verUnidad(u,true)});ch.appendChild(b)});
}
function verUnidad(u,toque){
  uSel=u;
  [].forEach.call($('plU').children,function(e){e.classList.toggle('on',e.dataset.id===u.id)});
  [].forEach.call($('chips').children,function(b){b.setAttribute('aria-pressed',String(b.dataset.id===u.id))});
  $('uNom').innerHTML='Unidad <span class="num">'+u.c+'</span>';
  $('uTipo').textContent=TIP[u.t]+' · Torre 2 · '+(u.p===4?'pisos\u00a04\u00a0y\u00a05':'piso\u00a0'+u.p);
  $('uPrecio').innerHTML=u.e==='d'?'<b>'+(u.$?usd(u.$):'Consultar')+'</b>'+(u.pref?'<span>Valor preferencial SI</span>':''):'<span class="gris">'+(u.e==='r'?'Reservada':'Vendida')+'</span>';
  $('uDatos').innerHTML=u.s.map(function(s){return '<div><dt>'+s[0]+'</dt><dd>'+s[1]+' m²</dd></div>'}).join('')+'<div class="total"><dt>Superficie total</dt><dd>'+u.tot+' m²</dd></div>';
  niv=0;$('niveles').hidden=(KA[u.id]||[]).length<2;en3d=true;giro=visto3d&&!sin3d&&!!MOD[clave()];pintaU();
  $('uFicha').hidden=!u.f;if(u.f)$('uFicha').href='/propiedades/'+u.f;
  var m=u.e==='d'?'Hola, estoy viendo Dock Garden y me interesa la unidad '+u.c+' ('+TIP[u.t]+', Torre 2).':'Hola, estoy viendo Dock Garden. Vi que la '+u.c+' ya no está disponible, ¿hay algo parecido?';
  ponerWa(m);
  if(GAL[u.t])tipologia(u.t==='2d'?'1d':u.t);
  var sc=document.querySelector('.planta-scroll');if(sc.scrollWidth>sc.clientWidth){var cx=(u.et[0]-30)/3380*sc.scrollWidth;sc.scrollTo({left:Math.max(0,cx-sc.clientWidth/2),behavior:toque&&!quieto?'smooth':'auto'})}
  if(toque&&window.innerWidth<900)setTimeout(function(){$('unidad').scrollIntoView({behavior:quieto?'auto':'smooth',block:'start'})},60);
}
function clave(){var k=KA[uSel.id]||[];return k[niv]||k[0]}
function nomU(){return 'unidad '+uSel.c+((KA[uSel.id]||[]).length>1?(niv?', piso 5 (terraza)':', piso 4'):'')}

/* ---------- modelo 3D real (paredes del plano de VERS) ---------- */
var giro3d=(function(){
  var cv=$('lienzo3d'),listo=false,cargando=false,R,esc,cam,grupo=null,idAct=null,vivo=false,raf=0;
  var cargado=null,base=25,base0=25,fAsp=1,az=-0.6,pol=0.8,dist=25,tAz=-0.6,tPol=0.8,tDist=25,auto=!quieto,x0=null,y0=0,a0=0,p0=0,largo=false;
  function script(src,ok){if(window.THREE)return ok();var e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=falla;document.head.appendChild(e)}
  function falla(){sin3d=true;giro=false;if(uSel)pintaU()}
  function prepara(ok){
    if(listo)return ok();if(cargando)return;cargando=true;
    script(THREE_URL,function(){
      if(muerto)return;
      try{
        R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});R.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
        R.outputEncoding=THREE.sRGBEncoding;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
        esc=new THREE.Scene();cam=new THREE.PerspectiveCamera(32,1.5,0.1,300);
        esc.add(new THREE.HemisphereLight(0xffffff,0xb9c4c0,0.62));
        var sol=new THREE.DirectionalLight(0xfff4e6,0.55);sol.position.set(9,20,7);sol.castShadow=true;sol.shadow.mapSize.set(2048,2048);
        var c=sol.shadow.camera;c.left=-16;c.right=16;c.top=16;c.bottom=-16;c.near=1;c.far=60;sol.shadow.bias=-0.0006;sol.shadow.radius=4;esc.add(sol);
        var piso=new THREE.Mesh(new THREE.PlaneGeometry(120,120),new THREE.ShadowMaterial({opacity:0.16}));piso.rotation.x=-Math.PI/2;piso.position.y=-0.02;piso.receiveShadow=true;esc.add(piso);
        listo=true;ok();
      }catch(e){falla()}
    });
  }
  function limpia(g){g.traverse(function(o){if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose()}})}
  function arma(id){
    if(grupo){esc.remove(grupo);limpia(grupo)}
    var d=MOD[id],k=d.mpp,cx=(d.bb[0]+d.bb[2])/2,cy=(d.bb[1]+d.bb[3])/2,H=0.95;
    var ancho=(d.bb[2]-d.bb[0])*k,fondo=(d.bb[3]-d.bb[1])*k;
    grupo=new THREE.Group();largo=ancho>fondo*2;base=Math.max(ancho,fondo)*1.62+3;fAsp=0;base0=base;tDist=dist=base;tPol=0.8;$('zTop').textContent='Desde arriba';
    cv.style.visibility='hidden';cargado=null;
    var tx=new THREE.TextureLoader().load(P+'top-'+id+'.webp',function(){if(idAct!==id)return;cargado=id;cv.style.visibility='';if(giro&&clave()===id)imgU.hidden=true});tx.encoding=THREE.sRGBEncoding;tx.anisotropy=R.capabilities.getMaxAnisotropy();
    var mx=Math.max(d.w,d.h),sx=d.alt?Math.round(384*d.w/mx):1,sy=d.alt?Math.round(384*d.h/mx):1,geo=new THREE.PlaneGeometry(d.w*k,d.h*k,sx,sy);
    var suelo=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:tx,transparent:true,alphaTest:0.5,roughness:0.92,metalness:0}));
    if(d.alt){var ai=new Image();ai.onload=function(){try{var c=document.createElement('canvas');c.width=sx+1;c.height=sy+1;var x=c.getContext('2d');x.drawImage(ai,0,0,sx+1,sy+1);var px=x.getImageData(0,0,sx+1,sy+1).data,pos=geo.attributes.position;for(var i=0;i<pos.count;i++)pos.setZ(i,px[i*4]/255*1.05);pos.needsUpdate=true;geo.computeVertexNormals();suelo.castShadow=true}catch(e){}};ai.src=P+'alt-'+id+'.png'}
    suelo.rotation.x=-Math.PI/2;suelo.position.set((d.w/2-cx)*k,0,(d.h/2-cy)*k);suelo.receiveShadow=true;grupo.add(suelo);
    var mat=new THREE.MeshStandardMaterial({color:0xe9e5dc,roughness:0.9,metalness:0});
    d.rects.forEach(function(q){var m=new THREE.Mesh(new THREE.BoxGeometry(q[2]*k,H,q[3]*k),mat);m.position.set((q[0]+q[2]/2-cx)*k,H/2,(q[1]+q[3]/2-cy)*k);m.castShadow=true;m.receiveShadow=true;grupo.add(m)});
    esc.add(grupo);idAct=id;
  }
  function mide(){var r=cv.getBoundingClientRect();if(!r.width)return;R.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix();var f=Math.max(1,1.35/cam.aspect);if(cam.aspect<1)f*=largo?1.02:0.8;if(f!==fAsp){tDist=dist=base*f;base0=base*f;fAsp=f}}
  function cuadro(){
    if(!vivo)return;
    if(auto&&x0===null)tAz+=0.0035;
    az+=(tAz-az)*0.12;pol+=(tPol-pol)*0.12;dist+=(tDist-dist)*0.12;
    cam.position.set(dist*Math.sin(pol)*Math.sin(az),dist*Math.cos(pol),dist*Math.sin(pol)*Math.cos(az));cam.lookAt(0,0.2,0);
    R.render(esc,cam);raf=requestAnimationFrame(cuadro);
  }
  cv.addEventListener('pointerdown',function(e){x0=e.clientX;y0=e.clientY;a0=tAz;p0=tPol;auto=false;try{cv.setPointerCapture(e.pointerId)}catch(_){}},{signal:sg});
  cv.addEventListener('pointermove',function(e){if(x0===null)return;tAz=a0-(e.clientX-x0)*0.008;if(e.pointerType!=='touch')tPol=Math.max(0.05,Math.min(1.25,p0-(e.clientY-y0)*0.006))},{signal:sg});
  function suelta(){x0=null}cv.addEventListener('pointerup',suelta,{signal:sg});cv.addEventListener('pointercancel',suelta,{signal:sg});
  $('zMas').addEventListener('click',function(){auto=false;tDist=Math.max(base0*0.4,tDist-base0*0.18)},{signal:sg});
  $('zMen').addEventListener('click',function(){auto=false;tDist=Math.min(base0*1.5,tDist+base0*0.18)},{signal:sg});
  $('zTop').addEventListener('click',function(){auto=false;var arriba=tPol>0.3;tPol=arriba?0.05:0.8;$('zTop').textContent=arriba?'En perspectiva':'Desde arriba'},{signal:sg});
  window.addEventListener('resize',function(){if(vivo)mide()},{signal:sg});
  return {
    cargo:function(id){return cargado===id},
    abre:function(){prepara(function(){if(!giro||muerto||!uSel)return;var id=clave();if(!MOD[id])return;if(idAct!==id)arma(id);mide();if(!vivo){vivo=true;raf=requestAnimationFrame(cuadro)}})},
    cierra:function(){vivo=false;cancelAnimationFrame(raf)},
    suelta:function(){vivo=false;cancelAnimationFrame(raf);if(!R)return;try{if(esc)limpia(esc);R.forceContextLoss();R.dispose()}catch(_){}}
  };
})();

function pintaU(){
  var k=clave(),hay=!!MOD[k],dup=(KA[uSel.id]||[]).length>1;
  if(!hay){en3d=false;giro=false}
  if(sin3d)giro=false;
  escena.classList.toggle('plano',!en3d);escena.classList.toggle('giro',giro);
  $('lienzo3d').hidden=$('zoom3d').hidden=!giro;imgU.hidden=giro&&giro3d.cargo(k);
  $('v360').hidden=!hay||sin3d;$('v3d').hidden=!hay;
  $('v360').setAttribute('aria-pressed',String(giro));$('v3d').setAttribute('aria-pressed',String(en3d&&!giro));$('v2d').setAttribute('aria-pressed',String(!en3d));
  $('nv0').setAttribute('aria-pressed',String(niv===0));$('nv1').setAttribute('aria-pressed',String(niv===1));
  if(giro)giro3d.abre(k);else giro3d.cierra();
  var src=P+(en3d?'top-'+k:'plano-'+uSel.id+(niv?'-t':''))+'.webp';
  if(imgU.getAttribute('src')!==src){imgU.classList.add('cargando');imgU.onload=imgU.onerror=function(){imgU.classList.remove('cargando')};imgU.src=src}
  imgU.alt=(en3d?'Planta amoblada de la ':'Plano de VERS de la ')+nomU();
  $('ilusAbajo').textContent=$('ilus').textContent=giro?'Paredes del plano de VERS. Muebles ilustrativos.':en3d?'Imagen ilustrativa. Vale el plano de VERS.':'Plano de VERS Arquitectos, con medidas.';
  escena.style.setProperty('--rx','0deg');escena.style.setProperty('--ry','0deg');
}
$('v3d').addEventListener('click',function(){en3d=true;giro=false;pintaU()},{signal:sg});
$('v2d').addEventListener('click',function(){en3d=false;giro=false;pintaU()},{signal:sg});
$('v360').addEventListener('click',function(){en3d=true;giro=true;visto3d=true;pintaU()},{signal:sg});
function nivel(n){if(niv===n)return;niv=n;if(en3d)giro=giro&&!!MOD[clave()];pintaU()}
$('nv0').addEventListener('click',function(){nivel(0)},{signal:sg});$('nv1').addEventListener('click',function(){nivel(1)},{signal:sg});
function inclina(e){
  if(!en3d||giro||quieto)return;var r=escena.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
  escena.style.setProperty('--ry',(x*26).toFixed(1)+'deg');escena.style.setProperty('--rx',(-y*20).toFixed(1)+'deg');
}
escena.addEventListener('pointermove',inclina,{signal:sg});escena.addEventListener('pointerdown',inclina,{signal:sg});
escena.addEventListener('pointerleave',function(e){if(e.pointerType==='touch')return;escena.style.setProperty('--rx','0deg');escena.style.setProperty('--ry','0deg')},{signal:sg});
/* el 3D arranca solo cuando la escena entra en pantalla y se pausa cuando sale */
if('IntersectionObserver' in window&&!quieto){var o3=new IntersectionObserver(function(en){if(en[0].isIntersecting&&uSel){o3.disconnect();visto3d=true;if(en3d&&!sin3d&&MOD[clave()]){giro=true;pintaU()}}},{threshold:0.35});o3.observe(escena);obs.push(o3)}
if('IntersectionObserver' in window){var oe=new IntersectionObserver(function(en){if(!giro||!uSel)return;if(en[0].isIntersecting)giro3d.abre(clave());else giro3d.cierra()},{threshold:0.01});oe.observe(escena);obs.push(oe)}

/* ---------- plano en grande ---------- */
(function(){
  var L=$('lupa'),im=$('lupaImg'),s=1,s0=1,tx=0,ty=0,pts={},ini=null,ult=0,antes=null;
  function aplica(){im.style.transform='translate('+tx+'px,'+ty+'px) scale('+s+')'}
  function limita(){
    var W=L.clientWidth,H=L.clientHeight,w=im.naturalWidth*s,h=im.naturalHeight*s;
    tx=w<=W?(W-w)/2:Math.min(0,Math.max(W-w,tx));ty=h<=H?(H-h)/2:Math.min(0,Math.max(H-h,ty));
  }
  function encaja(){var W=Math.max(L.clientWidth,1),H=Math.max(L.clientHeight-130,1);s0=s=Math.min(W/im.naturalWidth,H/im.naturalHeight);tx=0;ty=0;limita();ty=Math.max(ty,64);aplica()}
  function zoom(f,cx,cy){
    var n=Math.max(s0,Math.min(s0*7,s*f));if(cx==null){cx=L.clientWidth/2;cy=L.clientHeight/2}
    tx=cx-(cx-tx)*n/s;ty=cy-(cy-ty)*n/s;s=n;limita();aplica();
  }
  function abre(){
    antes=document.activeElement;$('lupaTit').textContent='Plano de la '+nomU();
    im.alt='Plano de VERS Arquitectos de la '+nomU()+', con medidas';
    L.hidden=false;document.documentElement.style.overflow='hidden';
    var id=uSel.id+(niv?'-t':''),src=P+'plano-hd-'+id+'.webp';
    if(im.getAttribute('src')!==src){im.style.visibility='hidden';im.onload=function(){im.style.visibility='';encaja()};im.onerror=function(){im.onerror=null;im.src=P+'plano-'+id+'.webp'};im.src=src}else encaja();
    $('lupaX').focus();
  }
  function cierra(){L.hidden=true;document.documentElement.style.overflow='';pts={};if(antes&&antes.focus)antes.focus()}
  $('agrandar').addEventListener('click',function(){if(en3d){en3d=false;giro=false;pintaU()}abre()},{signal:sg});
  imgU.addEventListener('click',function(){if(!en3d)abre()},{signal:sg});
  if(window.matchMedia('(hover:hover) and (pointer:fine)').matches)$('lupaAyuda').textContent='Usá la rueda del mouse o los botones para acercar';
  $('lupaX').addEventListener('click',cierra,{signal:sg});
  $('lupaMas').addEventListener('click',function(){zoom(1.6)},{signal:sg});$('lupaMen').addEventListener('click',function(){zoom(1/1.6)},{signal:sg});
  document.addEventListener('keydown',function(e){if(L.hidden)return;if(e.key==='Escape')cierra();else if(e.key==='+'||e.key==='=')zoom(1.4);else if(e.key==='-')zoom(1/1.4)},{signal:sg});
  L.addEventListener('wheel',function(e){e.preventDefault();zoom(Math.exp(-e.deltaY*0.0022),e.clientX,e.clientY)},{passive:false,signal:sg});
  im.addEventListener('pointerdown',function(e){
    e.preventDefault();try{im.setPointerCapture(e.pointerId)}catch(_){}pts[e.pointerId]={x:e.clientX,y:e.clientY};im.classList.add('arrastra');
    var k=Object.keys(pts);
    if(k.length===1){var ahora=Date.now();if(ahora-ult<300){zoom(s>s0*1.2?s0/s:2.5,e.clientX,e.clientY);ult=0}else ult=ahora}
    ini=null;
  },{signal:sg});
  im.addEventListener('pointermove',function(e){
    var p=pts[e.pointerId];if(!p)return;var k=Object.keys(pts);
    if(k.length===1){tx+=e.clientX-p.x;ty+=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;limita();aplica();return}
    p.x=e.clientX;p.y=e.clientY;var a=pts[k[0]],b=pts[k[1]],d=Math.hypot(a.x-b.x,a.y-b.y),cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
    if(ini){zoom(d/ini.d,cx,cy);tx+=cx-ini.cx;ty+=cy-ini.cy;limita();aplica()}
    ini={d:d,cx:cx,cy:cy};
  },{signal:sg});
  function suelta(e){delete pts[e.pointerId];ini=null;if(!Object.keys(pts).length)im.classList.remove('arrastra')}
  im.addEventListener('pointerup',suelta,{signal:sg});im.addEventListener('pointercancel',suelta,{signal:sg});
  window.addEventListener('resize',function(){if(!L.hidden)encaja()},{signal:sg});
})();

/* adentro */
var TABS=[['1d','1 dormitorio'],['3d','3 dormitorios'],['duplex','Dúplex']];
TABS.forEach(function(t){var b=document.createElement('button');b.type='button';b.dataset.t=t[0];b.textContent=t[1];b.addEventListener('click',function(){tipologia(t[0])});$('tabs').appendChild(b)});
function tipologia(t){
  [].forEach.call($('tabs').children,function(b){b.setAttribute('aria-pressed',String(b.dataset.t===t))});
  var L=GAL[t];$('gMini').innerHTML='';
  L.forEach(function(f,i){var b=document.createElement('button');b.type='button';b.setAttribute('aria-label',f[1]);b.setAttribute('aria-pressed',String(i===0));b.innerHTML='<img src="/images/dockgarden/x/'+f[0]+'-900.webp" alt="" loading="lazy">';
    b.addEventListener('click',function(){foto(f);[].forEach.call($('gMini').children,function(x){x.setAttribute('aria-pressed',String(x===b))})});$('gMini').appendChild(b)});
  foto(L[0]);
  $('gTours').innerHTML=(TOURS[t]||[]).map(function(r){return '<a href="'+urlTour(r[0])+'" target="_blank" rel="noopener"><img src="/images/dockgarden/x/360-'+r[2]+'.webp" alt=""><span><b>Recorrer en 360°</b><small>'+r[1]+'</small></span></a>'}).join('');
}
function foto(f){$('gImg').src='/images/dockgarden/x/'+f[0]+'-900.webp';$('gImg').alt=f[1]}
tipologia('1d');
return function(){tocado=true;muerto=true;ac.abort();obs.forEach(function(o){o.disconnect()});giro3d.suelta();document.documentElement.style.overflow='';window.removeEventListener('load',alCargar);if(vp){vp.removeEventListener('playing',alVer);try{vp.pause()}catch(_){}}if(ob)ob.disconnect();if(mq.removeEventListener)mq.removeEventListener('change',encuadre)};
}
