// ════════════════════════════════════════════════════════════════════
//  Massuco Inmobiliaria — rediseño del sitio (recorrido de scroll único)
//  Identidad "planos de Zona Oeste": header fijo, hero con composición
//  interactiva de fotos reales, línea roja que conecta secciones,
//  zona esquemática + catálogo, servicios, línea de tiempo y contacto.
//
//  CÓMO EDITAR:
//  - Catálogo de propiedades: properties.js (al lado de este archivo).
//  - Número de WhatsApp: WA_NUMBER acá abajo (y los links sueltos en
//    index.html — buscá "5491160931103").
//  - Los 6 servicios (texto real, verbatim): arreglo SERVICES acá abajo.
//  - Colores/tipografía: variables en styles.css (:root).
// ════════════════════════════════════════════════════════════════════
var WA_NUMBER = '5491160931103';
var PROPERTIES = (window.MASSUCO_PROPERTIES || []).slice();
var REDUCE_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var ZONE_ORDER = ['Merlo Centro','Merlo Sur','Merlo Norte','San Antonio de Padua','Parque San Martín','Francisco Álvarez','General Rodríguez','Libertad','Ituzaingó Norte','Moreno'];
var PRIVATE_LOCS = ['Barrio cerrado','Solar de Álvarez'];
var TYPE_ORDER = ['Casa','Departamento','PH','Dúplex','Galpón','Terreno','Local','Oficina'];

var DEFAULT_STATE = { tab:'all', loc:'all', type:'all', amb:'all', apto:false, bc:false };
var state = Object.assign({}, DEFAULT_STATE);
var curFichaId = null, curImgIdx = 0;
// Casa protagonista de la portada a pantalla completa:
// casa-terravista-hormigon (foto 20.jpg). Es la foto de mayor resolución
// del catálogo (~1206×1490px), con día soleado y cielo despejado, un
// encuadre frontal simétrico y un camino de entrada que lleva la mirada
// a la casa. El cielo y el camino dejan aire para el texto y los botones,
// tanto en el recorte horizontal de la compu como en el vertical del celu.
var PROTAGONIST_ID = 'casa-terravista-hormigon';

function isAvailable(p){ return !p.status; }
function isPrivate(p){ return PRIVATE_LOCS.indexOf(p.loc) !== -1; }
function byOrder(order){
  return function(a,b){
    var ia = order.indexOf(a), ib = order.indexOf(b);
    if(ia===-1) ia = 999; if(ib===-1) ib = 999;
    return ia - ib || a.localeCompare(b);
  };
}

// ── Cada paso de inicio va en su propio try/catch: si uno falla, el
// resto de la página sigue funcionando en vez de quedar en blanco. ──
function safe(fn, label){
  try{ fn(); }catch(e){ console.error('[Massuco] Falló "'+label+'":', e); }
}
// ════════════════════════════════════════════════════════════════════
//  INTRO — el logo cobra vida (≈2,1 s, una vez por sesión)
//  Capas del logo oficial: edificio, «m», «assuco», franja y techo+línea.
//  1) «massuco» aparece; el edificio cae y aterriza sobre el borde de la «m».
//  2) Impacto: la «m» se achata, «assuco» se aprieta; el edificio se agacha,
//     salta a la izquierda y encaja; las letras rebotan.
//  3) Entra la franja y la línea roja crece desde la base: logo oficial.
//  4) La línea sigue hasta los bordes y se abre en dos: revela la foto de
//     portada mientras el logo viaja al encabezado. Después, texto y botones.
//  Para volver a verla: agregar ?intro a la URL (o borrar la sesión).
// ════════════════════════════════════════════════════════════════════
var INTRO = { anims: [], done: false };
function introEnd(){
  if(INTRO.done) return; INTRO.done = true;
  var d = document.documentElement;
  INTRO.anims.forEach(function(a){ try{ a.cancel(); }catch(e){} });
  d.classList.remove('intro-on');
  if(REDUCE_MOTION) return;
  // Encabezado y portada aparecen; los botones ya responden.
  var fade = function(el, delay){ if(el && el.animate) el.animate([{opacity:0, transform:'translateY(14px)'},{opacity:1, transform:'none'}], {duration:420, delay:delay, easing:'cubic-bezier(.22,.8,.3,1)', fill:'backwards'}); };
  document.querySelectorAll('.hdr-nav, .hdr-right').forEach(function(el){ el.animate && el.animate([{opacity:0},{opacity:1}], {duration:260, easing:'ease-out'}); });
  document.querySelectorAll('.hero-copy > *').forEach(function(el, i){ fade(el, i * 70); });
  if(window.heroCountUp) setTimeout(heroCountUp, 260);
}
function runIntro(){
  var d = document.documentElement;
  if(!d.classList.contains('intro-on')) return;
  try{ sessionStorage.setItem('massucoIntro', '1'); }catch(e){}
  // Si se forzó con ?intro, se limpia la URL para que recargar no la repita
  if(/[?&]intro\b/.test(location.search) && history.replaceState){
    var q = location.search.replace(/([?&])intro(=[^&]*)?(&|$)/, function(m, a, b, c){ return c ? a : ''; }).replace(/[?&]$/, '');
    history.replaceState(null, '', location.pathname + q + location.hash);
  }
  window.scrollTo(0, 0);
  var logo = document.getElementById('introLogo'), intro = document.getElementById('intro');
  if(!logo || !logo.animate){ introEnd(); return; }
  intro.addEventListener('click', skipIntro);
  window.addEventListener('keydown', skipIntro, {once:true});
  // Espera a que las capas (y la foto) estén listas; si tardan, sigue sin intro
  var imgs = Array.prototype.slice.call(logo.querySelectorAll('img'));
  var ready = Promise.all(imgs.map(function(im){ return im.decode ? im.decode().catch(function(){}) : Promise.resolve(); }));
  var gave = false;
  var t = setTimeout(function(){ gave = true; introEnd(); }, 1800);
  ready.then(function(){ if(gave || INTRO.done) return; clearTimeout(t); playIntro(intro, logo); });
}
function skipIntro(){
  if(INTRO.done) return;
  INTRO.anims.forEach(function(a){ try{ a.finish(); }catch(e){} });
  introEnd();
}
function playIntro(intro, logo){
  var vw = window.innerWidth, vh = window.innerHeight;
  var hdrEl = document.querySelector('header'), hdrH = hdrEl ? hdrEl.getBoundingClientRect().height : 92;
  var L = Math.min(560, vw * 0.78), H = L * 640 / 1531;
  var x0 = (vw - L) / 2, y0 = Math.max(hdrH + 10, (vh - H) / 2 - H * 0.08);
  var barY = y0 + H * 594 / 640, barH = Math.max(4, H * 45 / 640);
  var barL = x0, barR = x0 + L * 1524 / 1531;
  logo.style.setProperty('--L', L + 'px');
  logo.style.transform = 'translate(' + x0 + 'px,' + y0 + 'px)';
  intro.style.setProperty('--top-h', (barY + barH) + 'px');
  intro.style.setProperty('--bot-y', barY + 'px');
  intro.style.setProperty('--bar-y', barY + 'px');
  intro.style.setProperty('--bar-h', barH + 'px');
  var q = function(sel){ return logo.querySelector(sel) || intro.querySelector(sel); };
  var A = function(el, kf, delay, dur, easing, fill){
    var a = el.animate(kf, {delay:delay, duration:dur, easing:easing || 'linear', fill:fill || 'both'});
    INTRO.anims.push(a); return a;
  };
  // Cada tramo entre keyframes con su propia suavidad (la línea de tiempo es
  // lineal, así el impacto cae exactamente en el mismo milisegundo para todas las capas)
  var ease = function(k){ if(!k.easing) k.easing = 'cubic-bezier(.25,.6,.35,1)'; return k; };
  // 1) «massuco» aparece
  A(q('.il-m'), [{opacity:0},{opacity:1}], 0, 260, 'ease-out');
  A(q('.il-a'), [{opacity:0},{opacity:1}], 40, 260, 'ease-out');
  // Edificio: caída corta → aterriza sobre la «m» → se agacha → salta → encaja
  var T0 = 180, TD = 780;   // impacto en T0 + 0.36·TD ≈ 460 ms; encaje ≈ 860 ms
  A(q('.il-b'), [{opacity:0},{opacity:1}], T0, 90);
  A(q('.il-b'), [
    {offset:0,   transform:'translate(6%,-84%)',   easing:'cubic-bezier(.5,0,.95,.6)'},
    {offset:.36, transform:'translate(6%,-56.9%)', easing:'linear'},
    {offset:.50, transform:'translate(6%,-56.9%)', easing:'cubic-bezier(.25,.7,.45,1)'},
    {offset:.66, transform:'translate(2.6%,-71%)', easing:'cubic-bezier(.55,0,.9,.55)'},
    {offset:.87, transform:'translate(0,0)',       easing:'linear'},
    {offset:1,   transform:'translate(0,0)'}
  ], T0, TD);
  A(q('.il-squash'), [
    {offset:0,   transform:'scale(1,1)'},
    {offset:.28, transform:'scale(.95,1.07)', easing:'linear'},
    {offset:.36, transform:'scale(1,1)', easing:'cubic-bezier(.1,.8,.3,1)'},
    {offset:.38, transform:'scale(1.13,.8)'},
    {offset:.405,transform:'scale(1.1,.84)'},
    {offset:.44, transform:'scale(.97,1.04)'},
    {offset:.48, transform:'scale(1.08,.87)'},
    {offset:.53, transform:'scale(.92,1.1)'},
    {offset:.65, transform:'scale(1,1)'},
    {offset:.84, transform:'scale(.97,1.05)'},
    {offset:.88, transform:'scale(1.08,.9)'},
    {offset:.95, transform:'scale(.99,1.01)'},
    {offset:1,   transform:'scale(1,1)'}
  ].map(ease), T0, TD);
  // 2) La «m» siente el peso; las letras de al lado se aprietan y rebotan
  A(q('.il-m'), [
    {offset:0,    transform:'scale(1,1)'},
    {offset:.36,  transform:'scale(1,1)', easing:'cubic-bezier(.1,.8,.3,1)'},
    {offset:.385, transform:'scale(1.13,.64)'},
    {offset:.415, transform:'scale(1.11,.68)'},
    {offset:.47,  transform:'scale(.95,1.08)'},
    {offset:.505, transform:'scale(1.05,.88)'},
    {offset:.535, transform:'scale(1.06,.86)'},
    {offset:.61,  transform:'scale(.97,1.05)'},
    {offset:.69,  transform:'scale(1.01,.985)'},
    {offset:.76,  transform:'scale(1,1)'},
    {offset:1,    transform:'scale(1,1)'}
  ].map(ease), T0, TD);
  A(q('.il-a'), [
    {offset:0,    transform:'scaleX(1)'},
    {offset:.36,  transform:'scaleX(1)', easing:'cubic-bezier(.1,.8,.3,1)'},
    {offset:.385, transform:'scaleX(.962)'},
    {offset:.415, transform:'scaleX(.966)'},
    {offset:.48,  transform:'scaleX(1.012)'},
    {offset:.535, transform:'scaleX(.985)'},
    {offset:.63,  transform:'scaleX(1)'},
    {offset:1,    transform:'scaleX(1)'}
  ].map(ease), T0, TD);
  // 3) Franja + techo y línea roja desde la base hacia la derecha
  A(q('.il-rojo'), [{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}], 840, 380, 'cubic-bezier(.3,0,.2,1)');
  A(q('.il-franja'), [{clipPath:'inset(0 78% 0 0)'},{clipPath:'inset(0 0% 0 0)'}], 900, 320, 'cubic-bezier(.3,0,.2,1)');
  // 4) La línea sigue hasta los bordes…
  var run = q('.intro-run'), T4 = 1290;
  A(run, [{opacity:0},{opacity:1}], T4, 1, 'linear', 'forwards');
  A(run, [
    {offset:0,  clipPath:'inset(0 ' + (vw - barR) + 'px 0 ' + barL + 'px)'},
    {offset:.6, clipPath:'inset(0 0px 0 ' + barL + 'px)'},
    {offset:1,  clipPath:'inset(0 0px 0 0px)'}
  ], T4, 290, 'cubic-bezier(.55,0,.3,1)', 'forwards');
  // …y se abre en dos: arriba se aloja bajo el encabezado, abajo sale de cuadro
  var TS = T4 + 270, SD = 560;
  intro.querySelectorAll('.intro-edge').forEach(function(e){ A(e, [{opacity:0},{opacity:1}], TS, 1); });
  A(run, [{opacity:1},{opacity:0}], TS + 10, 1, 'linear', 'forwards');
  A(q('.intro-top'), [{transform:'translateY(0)'},{transform:'translateY(' + (hdrH - barY - barH) + 'px)'}], TS, SD, 'cubic-bezier(.7,0,.2,1)');
  var last = A(q('.intro-bot'), [{transform:'translateY(0)'},{transform:'translateY(' + (vh - barY + 4) + 'px)'}], TS, SD, 'cubic-bezier(.7,0,.2,1)');
  // El logo viaja a la posición real del encabezado (FLIP)
  var r = document.getElementById('hdrLogo').getBoundingClientRect();
  var s = r.width / L;
  A(logo, [
    {transform:'translate(' + x0 + 'px,' + y0 + 'px) scale(1)'},
    {transform:'translate(' + r.left + 'px,' + r.top + 'px) scale(' + s + ')'}
  ], TS - 40, SD + 20, 'cubic-bezier(.65,0,.25,1)');
  last.finished.then(introEnd, function(){});
}

document.addEventListener('DOMContentLoaded', function(){
  safe(function(){ try{ runIntro(); }catch(e){ introEnd(); throw e; } }, 'introducción animada');
  if(!window.MASSUCO_PROPERTIES || !window.MASSUCO_PROPERTIES.length){
    var warn = document.createElement('div');
    warn.style.cssText = 'background:#D90429;color:#fff;text-align:center;font-size:13px;font-weight:700;padding:10px 14px;';
    warn.textContent = '⚠️ No se pudo cargar properties.js — abrí este sitio desde su propia carpeta (nuevo-sitio), con properties.js al lado de index.html.';
    document.body.insertBefore(warn, document.body.firstChild);
  }
  safe(animateHeroStats, 'cifras animadas del hero');
  safe(setupHeroParallax, 'parallax de la portada');
  safe(setupAutoReveal, 'aparición de títulos y bloques');
  safe(setupDestacadas, 'propiedades destacadas');
  safe(restoreFilters, 'recuperar filtros de la visita');
  safe(setupFilterOptions, 'opciones de filtros');
  safe(function(){ syncFilterUI(false); }, 'estado de filtros');
  safe(renderAll, 'listado de propiedades');
  safe(setupHeroStats, 'datos de la portada');
  safe(fillOpCounts, 'cantidades de Comprar y Alquilar');
  safe(setupViews, 'vistas por sección');
  safe(setupOwnerForm, 'formulario de propietarios');
  safe(setupWaFeedback, 'respuesta al tocar WhatsApp');
  safe(setupServices, 'servicios');
  safe(setupVacaciones, 'sección Vacaciones');
  safe(setupReveal, 'animación al scrollear');
  safe(setupHistoriaReveal, 'resaltado de texto en Nosotros');
  safe(setupKeys, 'teclado');
  safe(function(){ moveTabInd(false); window.addEventListener('resize', function(){ moveTabInd(false); }); }, 'indicador de pestañas');
  safe(function(){
    var params = new URLSearchParams(location.search);
    var p = params.get('prop');
    if(p && PROPERTIES.some(function(x){return x.id===p;})) openFicha(p, true);
  }, 'ficha por link');
});

function fillSelect(sel, items){
  if(!sel) return;
  items.forEach(function(v){
    var o = document.createElement('option');
    o.value = v; o.textContent = v;
    sel.appendChild(o);
  });
}

// ════════════════════════════════════════════════════════════════════
//  VISTAS — cada opción del menú abre su propio contenido
//  La página tiene un solo HTML, pero cada sección de <main> pertenece a
//  una vista (atributo data-view). Se muestra solo la vista elegida, así
//  el scroll recorre únicamente esa sección hasta el pie (antes, al bajar
//  por Propiedades se terminaba en Costa Atlántica). Encabezado, pie y
//  WhatsApp son comunes.
//  · URL: massuco.com.ar/#propiedades, #vacaciones, etc. (Inicio sin #).
//  · Atrás / Adelante del navegador vuelven a la vista anterior con sus
//    filtros y el punto del listado donde estaba la persona.
//  · Al abrir una vista nueva arranca desde arriba, en un solo paso.
// ════════════════════════════════════════════════════════════════════
var VIEWS = ['inicio','propiedades','servicios','vacaciones','nosotros','propietarios','contacto'];
var curView = null;
function viewOf(id){
  if(VIEWS.indexOf(id) !== -1) return id;
  var el = document.getElementById(id);
  var sec = el && el.closest('[data-view]');
  return sec ? sec.dataset.view : null;
}
function viewFromUrl(){
  var h = (location.hash || '').replace('#', '');
  return (h && viewOf(h)) || 'inicio';
}
function markNav(v){
  document.querySelectorAll('#hdrNav a[data-sec]').forEach(function(a){
    var on = a.dataset.sec === v;
    a.classList.toggle('active', on);
    if(on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.querySelectorAll('#mobileMenu a[data-sec], #subnav a[data-sec]').forEach(function(a){
    a.classList.toggle('active', a.dataset.sec === v);
  });
}
function applyView(v){
  curView = v;
  document.body.setAttribute('data-view', v);
  document.querySelectorAll('main > [data-view]').forEach(function(sec){
    sec.hidden = sec.dataset.view !== v;
  });
  markNav(v);
  // Lo que mide su lugar en la página (pestañas, mapa) se recalcula.
  window.dispatchEvent(new Event('resize'));
  if(v === 'propiedades' && window.MAP && MAP.map) setTimeout(function(){ MAP.map.invalidateSize(); }, 60);
}
// Guarda en la entrada actual del historial dónde estaba la persona.
function rememberPos(){
  if(!history.replaceState || !curView) return;
  var st = Object.assign({}, history.state || {}, {view: curView, y: Math.round(window.pageYOffset)});
  if(curView === 'propiedades') st.f = JSON.stringify(state);
  try{ history.replaceState(st, '', location.href); }catch(e){}
}
function viewUrl(v){ return location.pathname + (v === 'inicio' ? '' : '#' + v); }
// Abre una vista desde arriba. Si ya estaba abierta, sube al comienzo
// con un único desplazamiento suave.
function showView(v){
  closeMenuNow();
  if(v === curView){ smoothScrollTo(function(){ return 0; }); return; }
  rememberPos();
  try{ history.pushState({view: v, y: 0}, '', viewUrl(v)); }catch(e){}
  _goTok++;
  applyView(v);
  _scrollNow(0);
  var main = document.getElementById('contenido');
  if(main && main.animate && !REDUCE_MOTION) main.animate([{opacity:0},{opacity:1}], {duration:220, easing:'ease-out'});
}
// Atrás / Adelante: vuelve a la vista con sus filtros y su posición.
window.addEventListener('popstate', function(){
  if(new URLSearchParams(location.search).get('prop')) return; // lo maneja la ficha
  var st = history.state || {};
  var v = st.view || viewFromUrl();
  if(v === curView) return; // por ejemplo, al cerrar una ficha: nada se mueve
  closeMenuNow();
  _goTok++;
  if(v === 'propiedades' && st.f){
    try{
      state = Object.assign({}, DEFAULT_STATE, JSON.parse(st.f));
      syncFilterUI(false); renderAll();
    }catch(e){}
  }
  applyView(v);
  var y = st.y || 0;
  _scrollNow(y);
  requestAnimationFrame(function(){ _scrollNow(y); });
});
function setupViews(){
  if('scrollRestoration' in history) history.scrollRestoration = 'manual';
  var v = viewFromUrl();
  applyView(v);
  try{ history.replaceState(Object.assign({}, history.state || {}, {view: v}), '', location.href); }catch(e){}
  var h = (location.hash || '').replace('#', '');
  if(h && h !== v && document.getElementById(h)){ setTimeout(function(){ goTo(h); }, 300); return; }
  // Un link con #seccion hace que el navegador baje solo hasta el ancla:
  // la vista abre desde arriba.
  _scrollNow(0);
  window.addEventListener('load', function(){ if(window.pageYOffset < 300) _scrollNow(0); }, {once:true});
}

// ── Desplazamiento dentro de la vista: un solo recorrido, sin rebote ──
// El menú del celular se cierra al instante antes de medir; el destino
// se recalcula en cada cuadro (si una foto carga, lo sigue sin rebotar)
// y al llegar la posición se sostiene un momento sin animación. Tocar,
// la ruedita o el teclado lo cancelan; siempre gana la última opción.
function goToTarget(el){
  var header = document.querySelector('header');
  var menu = document.getElementById('mobileMenu');
  var headerH = header ? header.offsetHeight : 0;
  if(menu && header && header.contains(menu)) headerH -= menu.offsetHeight;
  var max = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(0, Math.min(max, el.getBoundingClientRect().top + window.pageYOffset - headerH - 14));
}
function closeMenuNow(){
  var m = document.getElementById('mobileMenu');
  if(!m || !m.classList.contains('open')) return;
  m.style.transition = 'none';
  toggleMenu(false);
  void m.offsetHeight;
  m.style.transition = '';
}
var _goTok = 0;
function _scrollNow(y){
  try{ window.scrollTo({top: y, left: 0, behavior: 'instant'}); }
  catch(e){ window.scrollTo(0, y); }
}
// Ir a una opción del menú (o a un bloque dentro de una vista).
function goTo(id){
  var v = viewOf(id);
  if(!v) return;
  if(id === v){ showView(v); return; }
  if(v !== curView) showView(v);
  var el = document.getElementById(id);
  if(el) smoothScrollTo(function(){ return goToTarget(el); });
}
function smoothScrollTo(getY){
  closeMenuNow();
  var tok = ++_goTok;
  var cancelled = false;
  function cancel(){ cancelled = true; off(); }
  function off(){
    window.removeEventListener('wheel', cancel);
    window.removeEventListener('touchstart', cancel);
    window.removeEventListener('keydown', cancel);
  }
  function alive(){ return !cancelled && tok === _goTok; }
  var y0 = window.pageYOffset;
  var dist = Math.abs(getY() - y0);
  var dur = REDUCE_MOTION ? 0 : Math.min(900, Math.max(380, 280 + dist * 0.12));
  var t0 = null;
  function ease(t){ return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2; }
  function step(now){
    if(!alive()) return;
    if(t0 === null) t0 = now;
    var k = dur ? Math.min(1, (now - t0) / dur) : 1;
    _scrollNow(Math.round(y0 + (getY() - y0) * ease(k)));
    if(k < 1) requestAnimationFrame(step);
    else hold(now);
  }
  function hold(start){
    (function h(now){
      if(!alive()) return;
      var t = getY();
      if(Math.abs(window.pageYOffset - t) > 1) _scrollNow(t);
      if(now - start < 1500) requestAnimationFrame(h); else off();
    })(start);
  }
  setTimeout(function(){
    if(!alive()) return;
    window.addEventListener('wheel', cancel, {passive:true});
    window.addEventListener('touchstart', cancel, {passive:true});
    window.addEventListener('keydown', cancel);
  }, 0);
  requestAnimationFrame(step);
}
function toggleMenu(force){
  var m = document.getElementById('mobileMenu');
  var btn = document.getElementById('menuBtn');
  var open = (typeof force === 'boolean') ? force : !m.classList.contains('open');
  m.classList.toggle('open', open);
  btn.setAttribute('aria-expanded', open ? 'true' : 'false');
}
// Comprar / Alquilar desde la portada: el botón queda marcado, el MISMO
// catálogo único se abre con esa operación ya elegida (el resto de los
// filtros arranca limpio) y bajamos hasta el listado.
function verCatalogo(opts, btn){
  var op = opts && opts.op;
  document.querySelectorAll('.hero-op').forEach(function(b){ b.classList.remove('is-picking'); });
  if(btn && !REDUCE_MOTION){ void btn.offsetWidth; btn.classList.add('is-picking'); }
  state = Object.assign({}, DEFAULT_STATE, op ? {tab:op} : {});
  syncFilterUI(true);
  renderAll();
  // En celular el mapa ocupa mucho alto: bajamos directo al catálogo.
  goTo('propiedades');
}
// Menú «Countries y barrios cerrados»: catálogo con ese filtro ya marcado.
function verCountries(){
  state = Object.assign({}, DEFAULT_STATE, {bc:true});
  syncFilterUI(true);
  renderAnimated();
  goTo('propiedades');
}
// «Ver todas las propiedades»: catálogo completo, sin filtros.
function verTodas(){
  state = Object.assign({}, DEFAULT_STATE);
  syncFilterUI(true);
  renderAnimated();
  goTo('propiedades');
}

// ── Parallax suave de la foto de portada: se mueve más lento que el
// scroll, solo mientras la portada está en pantalla. ──
function setupHeroParallax(){
  if(REDUCE_MOTION) return;
  var media = document.getElementById('heroMedia');
  var hero = document.getElementById('inicio');
  if(!media || !hero) return;
  var ticking = false;
  function upd(){
    ticking = false;
    var y = window.pageYOffset;
    if(y > hero.offsetHeight) return;
    media.style.transform = 'translate3d(0,' + (y * 0.28).toFixed(1) + 'px,0)';
  }
  window.addEventListener('scroll', function(){ if(!ticking){ ticking = true; requestAnimationFrame(upd); } }, {passive:true});
}

// ── Cifras reales del hero (59 años / 2ª generación / matrícula 2790)
// contando hacia arriba al cargar la portada, en vez del cartel rojo
// "Zona Oeste · Merlo · Desde 1967". Con prefers-reduced-motion los
// números aparecen directamente en su valor final, sin animar. ──
function animateHeroStats(){
  var items = document.querySelectorAll('#heroStatsLive .hsl-n');
  if(!items.length) return;
  if(REDUCE_MOTION){
    items.forEach(function(el){ el.textContent = el.dataset.text || el.dataset.count; });
    return;
  }
  var DURATION = 1100;
  var t0 = null;
  function step(ts){
    if(t0 === null) t0 = ts;
    var p = Math.min(1, (ts - t0) / DURATION);
    var eased = 1 - Math.pow(1 - p, 3); // ease-out cúbico
    items.forEach(function(el){
      if(el.dataset.text){
        el.textContent = eased > .4 ? el.dataset.text : '—';
      } else {
        var target = parseInt(el.dataset.count, 10);
        el.textContent = Math.round(target * eased);
      }
    });
    if(p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// Marca en el menú de arriba la sección que se está viendo
function setupScrollSpy(){
  var ids = ['inicio','propiedades','servicios','vacaciones','nosotros','propietarios','contacto'];
  var secs = ids.map(function(id){ return document.getElementById(id); }).filter(Boolean);
  var links = document.querySelectorAll('#hdrNav a[data-sec]');
  if(!secs.length || !links.length || !('IntersectionObserver' in window)) return;
  function mark(id){
    links.forEach(function(a){
      var on = a.dataset.sec === id;
      a.classList.toggle('active', on);
      if(on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  }
  var io = new IntersectionObserver(function(ents){
    ents.forEach(function(e){ if(e.isIntersecting) mark(e.target.id); });
  }, {rootMargin:'-45% 0px -50% 0px'});
  secs.forEach(function(s){ io.observe(s); });
  mark('inicio');
}

// ════════════════════════════════════════════════════════════════════
//  DATOS DE LA PORTADA — 59 años · 2ª generación · Matrícula 2790
//  Los números cuentan al aparecer; al pasar el mouse o tocarlos se
//  iluminan (sin carteles: solo un brillo suave).
// ════════════════════════════════════════════════════════════════════
function heroCountUp(){
  if(heroCountUp.done) return; heroCountUp.done = true;
  if(REDUCE_MOTION) return;
  document.querySelectorAll('#heroStats [data-count]').forEach(function(el, k){
    var to = +el.dataset.count, from = +(el.dataset.from || 0), dur = 1100 + k * 150, t0 = null;
    el.textContent = from;
    function step(ts){
      if(t0 === null) t0 = ts;
      var x = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - x, 3);
      el.textContent = Math.round(from + (to - from) * e);
      if(x < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  });
}
// Portada: cuántas propiedades hay en venta y en alquiler (stock real)
function fillOpCounts(){
  var av = availableProps();
  document.querySelectorAll('[data-op-count]').forEach(function(el){
    var op = el.getAttribute('data-op-count');
    var n = av.filter(function(p){ return p.op === op; }).length;
    if(n) el.textContent = n + (op === 'sale' ? ' en venta' : ' en alquiler');
  });
}
function setupHeroStats(){
  if(!document.getElementById('heroStats')) return;
  window.heroCountUp = heroCountUp;
  // Sin intro (o ya vista en esta visita): contar apenas carga
  if(!document.documentElement.classList.contains('intro-on')) setTimeout(heroCountUp, 350);
}

// ════════════════════════════════════════════════════════════════════
//  1. INICIO — portada azul + Propiedades destacadas (tarjetas reales)
// ════════════════════════════════════════════════════════════════════

// Fotos de Destacadas: las más lindas y parejas del catálogo.
//  · fotos-lindas.js (generado por herramientas/elegir-fotos.py) trae, por
//    propiedad, sus mejores fotos con un puntaje (cielo, verde, luz, pileta).
//  · Si una propiedad nueva todavía no está ahí, el navegador la evalúa solo
//    (cuando la web está en un servidor) y la recuerda para la próxima visita.
//  · En properties.js, "espiral": true la fuerza y "espiral": false la saca.
//  · De las mejores se eligen las 8 de luz y color más parecidos entre sí,
//    para que la transición se vea pareja.
var SPIRAL_SKIP_TYPES = /terreno|galp|local|oficina/i;
var FOTO_CACHE_KEY = 'massucoFotos1';
function fotoCache(){ try{ return JSON.parse(localStorage.getItem(FOTO_CACHE_KEY) || '{}'); }catch(e){ return {}; } }

// Misma fórmula que score() en herramientas/elegir-fotos.py
function scorePhoto(px, w, h){
  var n = w*h, sky=0, green=0, dark=0, blown=0, build=0, pool=0, mid=0, lsum=0, sat=0;
  for(var k=0;k<n;k++){
    var r=px[k*4], g=px[k*4+1], b=px[k*4+2], y=Math.floor(k/w);
    var l=(0.2126*r+0.7152*g+0.0722*b)/255; lsum+=l;
    var mx=Math.max(r,g,b), mn=Math.min(r,g,b); sat += mx ? (mx-mn)/mx : 0;
    if(l<0.12) dark++; if(l>0.96) blown++;
    var isSky = b>r+18 && b>=g && l>0.4, isGreen = g>r+6 && g>b+4;
    if(y<h*0.3 && isSky) sky++;
    if(y>=h*0.5 && isGreen) green++;
    if(y>=h*0.5 && b>r+30 && g>r+20 && l>0.35) pool++;
    if(y>=h*0.25 && y<h*0.75){ mid++; if(!isSky && !isGreen) build++; }
  }
  var mean=lsum/n; sat/=n; sky/=(n*0.3); green/=(n*0.5); dark/=n; blown/=n; build/=mid; pool/=(n*0.5);
  var expo=1-Math.min(1,Math.abs(mean-0.56)/0.3), satf=1-Math.min(1,Math.abs(sat-0.32)/0.3);
  var s = 2.2*Math.min(sky,1) + 1.0*Math.min(green/0.4,1) + 1.2*expo + 0.6*satf
        + 1.0*Math.min(build/0.45,1) + 1.2*Math.min(pool/0.06,1)
        - 1.8*Math.max(0,green-0.7)/0.3 - 2.5*dark - 1.5*blown
        - (build < 0.35 ? 1.5 : 0);
  return {s:Math.round(s*1000)/1000, t:[Math.round(mean*1000)/1000, Math.round(sat*1000)/1000, pool/0.06 >= 1 ? 1 : 0]};
}
// Evalúa en segundo plano las propiedades que no están en fotos-lindas.js
function scoreMissingPhotos(pool){
  if(!/^https?:/.test(location.protocol) || !window.HTMLCanvasElement) return; // en file:// el navegador no deja leer píxeles
  var cache = fotoCache(), todo = [];
  pool.forEach(function(p){
    if((window.FOTOS_LINDAS && FOTOS_LINDAS[p.id]) || cache[p.id]) return;
    p.imgs.slice(0,4).forEach(function(src, i){ todo.push({p:p, i:i, src:src}); });
  });
  if(!todo.length) return;
  var cv = document.createElement('canvas'); cv.width = cv.height = 32;
  var cx = cv.getContext('2d', {willReadFrequently:true});
  var results = {};
  (function next(){
    var job = todo.shift();
    if(!job){
      var c = fotoCache();
      Object.keys(results).forEach(function(id){ c[id] = results[id].sort(function(a,b){ return b.s-a.s; }).slice(0,3); });
      try{ localStorage.setItem(FOTO_CACHE_KEY, JSON.stringify(c)); }catch(e){}
      return;
    }
    var im = new Image();
    im.onload = function(){
      try{
        if(Math.min(im.naturalWidth, im.naturalHeight) >= 700){
          cx.drawImage(im, 0, 0, 32, 32);
          var r = scorePhoto(cx.getImageData(0,0,32,32).data, 32, 32);
          (results[job.p.id] = results[job.p.id] || []).push({i:job.i, s:r.s, t:r.t});
        }
      }catch(e){}
      setTimeout(next, 30);
    };
    im.onerror = function(){ setTimeout(next, 30); };
    im.src = job.src;
  })();
}
// PROPIEDADES DESTACADAS de la portada, elegidas a mano: [id, n° de foto].
// Cada foto abre la ficha de su propiedad. Si una se vende o alquila, sale
// sola y su lugar lo completa la elección automática de fotos lindas.
var DESTACADAS = [
  ['casa-terravista', 1],
  ['victoriano-loza-1042', 1],
  ['salta-700', 20],
  ['scalabrini-ortiz-400', 5],
  ['casa-terravista-hormigon', 1],
  ['dorrego-2844', 27],
  ['victoriano-loza-94', 1],
  ['bolivar-946', 26]
];
function pickDestacadas(){
  var out = [];
  DESTACADAS.forEach(function(d){
    var p = PROPERTIES.find(function(x){ return x.id === d[0]; });
    if(p && isAvailable(p) && p.imgs && p.imgs[d[1]-1]) out.push({p:p, src:p.imgs[d[1]-1]});
  });
  return out;
}
function pickSpiralPhotos(){
  var dest = pickDestacadas();
  if(dest.length >= 8) return dest.slice(0, 8);
  var auto = pickSpiralPhotosAuto().filter(function(c){ return !dest.some(function(d){ return d.p === c.p; }); });
  return dest.concat(auto).slice(0, 8);
}
function pickSpiralPhotosAuto(){
  var pool = PROPERTIES.filter(function(p){
    return isAvailable(p) && p.imgs && p.imgs.length && p.espiral !== false && (p.espiral === true || !SPIRAL_SKIP_TYPES.test(p.type || ''));
  });
  var lindas = window.FOTOS_LINDAS || {}, cache = fotoCache(), seenAddr = {};
  var cands = [];
  pool.forEach(function(p){
    var best = (lindas[p.id] || cache[p.id] || [])[0];
    // misma dirección con número (venta y alquiler de la misma casa); un barrio sin número no cuenta
    var key = /\d/.test(p.addr || '') ? p.addr.toLowerCase() : p.id;
    if(seenAddr[key]) return;           // misma casa en venta y alquiler: una sola vez
    seenAddr[key] = true;
    if(best && p.imgs[best.i]) cands.push({p:p, src:p.imgs[best.i], s:best.s + (p.espiral === true ? 10 : 0), t:best.t});
  });
  cands.sort(function(a,b){ return b.s - a.s; });
  var top = cands.slice(0, 16), picks = [];
  if(top.length){
    // homogeneidad: un leve empujón a las de luz y saturación parecidas a la
    // mediana del grupo, y como mucho 2 piletas para que haya casas variadas
    function med(k){ var v = top.map(function(c){ return c.t[k]; }).sort(); return v[Math.floor(v.length/2)]; }
    var mL = med(0), mS = med(1), pools = 0;
    top.forEach(function(c){ c.h = c.s - 2*Math.hypot(c.t[0]-mL, (c.t[1]-mS)*0.7); });
    top.sort(function(a,b){ return b.h - a.h; }).forEach(function(c){
      if(picks.length >= 8) return;
      if(c.t[2]){ if(pools >= 2) return; pools++; }
      picks.push(c);
    });
  }
  // si faltan (catálogo sin puntajes, p. ej. abierto como archivo), completar con portadas
  pool.forEach(function(p){
    if(picks.length >= 8 || picks.some(function(c){ return c.p === p; })) return;
    picks.push({p:p, src:p.imgs[0]});
  });
  safe(function(){ scoreMissingPhotos(pool); }, 'puntaje de fotos nuevas');
  return picks.slice(0, 8);
}
// Destacadas en la portada: tarjetas reales (foto, precio, zona y
// diferencial) en una grilla que se recorre con el scroll normal, sin
// pantallas fijas ni animaciones que "traben" el desplazamiento.
// Alternamos venta y alquiler para que se vea variado.
function setupDestacadas(){
  var grid = document.getElementById('destGrid');
  if(!grid) return;
  var picks = pickSpiralPhotos();
  var sale = picks.filter(function(c){ return c.p.op !== 'rent'; });
  var rent = picks.filter(function(c){ return c.p.op === 'rent'; });
  var mixed = [];
  while(sale.length || rent.length){
    if(sale.length) mixed.push(sale.shift());
    if(rent.length && mixed.length % 2) mixed.push(rent.shift());
    if(!sale.length && rent.length) mixed.push(rent.shift());
  }
  grid.innerHTML = mixed.slice(0, 8).map(function(c){ return propCardHTML(c.p, c.src); }).join('');
  var n = document.getElementById('destTotal');
  if(n) n.textContent = PROPERTIES.filter(isAvailable).length;
}

// ════════════════════════════════════════════════════════════════════
//  2. PROPIEDADES — catálogo único + mapa satelital (Leaflet)
//  Un solo catálogo con TODAS las propiedades disponibles (las vendidas o
//  alquiladas no se listan). Los filtros se combinan: operación + tipo +
//  zona + ambientes + apto crédito. Listado, contador y mapa leen el MISMO
//  estado (`state`), así que siempre muestran el mismo conjunto.
// ════════════════════════════════════════════════════════════════════
var ZONE_LABEL = {
  'Barrio cerrado':'Countries y barrios cerrados',
  'Barrio cerrado|Terravista':'Barrio Terravista',
  'Barrio cerrado|Country Banco Provincia':'Country Banco Provincia'
};
var TYPE_PLURAL = { 'Casa':'Casas','Departamento':'Departamentos','PH':'PH','Dúplex':'Dúplex','Terreno':'Terrenos','Lote':'Lotes','Local':'Locales','Oficina':'Oficinas','Galpón':'Galpones' };
function zoneLabel(z){ return ZONE_LABEL[z] || z; }
function typeLabel(t){ return TYPE_PLURAL[t] || t; }
function esc(v){ return String(v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'); }
function availableProps(){ return PROPERTIES.filter(isAvailable); }
// Grupo de ubicación de cada propiedad. Los barrios cerrados están en
// lugares distintos, así que se separan según el barrio que figura en la
// dirección publicada (si aparece otro barrio, queda en «Barrios cerrados»).
function groupKey(p){
  if(p.loc === 'Barrio cerrado'){
    var t = (p.addr || '') + ' ' + (p.title || '');
    if(/terravista/i.test(t)) return 'Barrio cerrado|Terravista';
    if(/banco provincia/i.test(t)) return 'Barrio cerrado|Country Banco Provincia';
  }
  return p.loc;
}
// Countries y barrios cerrados/privados (filtro propio, además de la zona)
function isGated(p){ return p.loc === 'Barrio cerrado' || /barrio (cerrado|privado)|country/i.test((p.loc||'')+' '+(p.title||'')); }
function locMatches(p, loc){ return loc === 'all' || p.loc === loc || groupKey(p) === loc; }
// Opciones de zona: cada localidad y, dentro de barrios cerrados, cada barrio
function zoneOptions(){
  var seen = {}, subs = {};
  availableProps().forEach(function(p){
    if(!p.loc) return;
    seen[p.loc] = true;
    var g = groupKey(p); if(g !== p.loc){ (subs[p.loc] = subs[p.loc] || {})[g] = true; }
  });
  var out = [];
  Object.keys(seen).sort(byOrder(ZONE_ORDER.concat(['Barrio cerrado','Solar de Álvarez']))).forEach(function(z){
    out.push({key:z, child:false});
    if(subs[z]) Object.keys(subs[z]).sort().forEach(function(g){ out.push({key:g, child:true}); });
  });
  return out;
}
// ¿La propiedad pasa los filtros? `skip` ignora un filtro, para calcular
// cuántos resultados daría cada opción de ese filtro.
function matchesFilters(p, skip){
  if(!isAvailable(p)) return false;
  if(skip!=='tab'  && state.tab !== 'all' && p.op !== state.tab) return false;
  if(skip!=='loc'  && !locMatches(p, state.loc)) return false;
  if(skip!=='type' && state.type !== 'all' && p.type !== state.type) return false;
  if(skip!=='amb'  && state.amb !== 'all' && String(p.ambientes) !== String(state.amb)) return false;
  if(skip!=='apto' && state.apto && !p.aptoCredito) return false;
  if(skip!=='bc'   && state.bc && !isGated(p)) return false;
  return true;
}
function countBy(skip, key){
  var c = {};
  PROPERTIES.forEach(function(p){ if(matchesFilters(p, skip)) c[p[key]] = (c[p[key]]||0) + 1; });
  return c;
}
function countByZone(){
  var c = {};
  PROPERTIES.forEach(function(p){
    if(!matchesFilters(p, 'loc')) return;
    c[p.loc] = (c[p.loc]||0) + 1;
    var g = groupKey(p); if(g !== p.loc) c[g] = (c[g]||0) + 1;
  });
  return c;
}
function setZone(loc){
  state.loc = loc;
  syncFilterUI(true);
  renderAnimated();
}
function setTab(tab){
  state.tab = tab;
  syncFilterUI(true);
  renderAnimated();
}
function setType(t){
  state.type = t;
  syncFilterUI(true);
  renderAnimated();
}
// Cambio de filtro: el listado anterior sale rápido (180ms) y el nuevo
// entra escalonado. Con movimiento reducido, cambia al instante.
var renderTimer = null;
function renderAnimated(){
  var grid = document.getElementById('propGrid');
  if(REDUCE_MOTION || !grid){ renderAll(); return; }
  clearTimeout(renderTimer);
  grid.classList.add('is-leaving');
  renderTimer = setTimeout(function(){
    renderAll();
    grid.classList.remove('is-leaving');
  }, 180);
}
// Píldora azul que se desliza hasta la pestaña elegida
function moveTabInd(animate){
  var ind = document.getElementById('tabInd');
  var active = document.querySelector('.tabs-row .tab.active');
  if(!ind || !active) return;
  ind.classList.toggle('no-anim', !animate || REDUCE_MOTION);
  ind.style.width = active.offsetWidth + 'px';
  ind.style.transform = 'translateX(' + active.offsetLeft + 'px)';
  if(animate && !REDUCE_MOTION){ ind.classList.remove('flash'); void ind.offsetWidth; ind.classList.add('flash'); }
}
function setupFilterOptions(){
  // Tipos: solo los que existen en el catálogo disponible
  var types = Array.from(new Set(availableProps().map(function(p){return p.type;}).filter(Boolean))).sort(byOrder(TYPE_ORDER));
  document.getElementById('typeChips').innerHTML =
    '<button type="button" class="type-chip" data-type="all" onclick="setType(\'all\')">Todos <span class="tc-n"></span></button>' +
    types.map(function(t){
      return '<button type="button" class="type-chip" data-type="'+esc(t)+'" onclick="setType(\''+t+'\')">'+typeLabel(t)+' <span class="tc-n"></span></button>';
    }).join('');
  var locSel = document.getElementById('f-loc');
  zoneOptions().forEach(function(z){
    var o = document.createElement('option'); o.value = z.key; o.dataset.child = z.child ? '1' : ''; locSel.appendChild(o);
  });
  var ambs = Array.from(new Set(availableProps().map(function(p){return p.ambientes;}).filter(function(v){return v;}))).sort(function(a,b){return a-b;});
  var sel = document.getElementById('f-amb');
  ambs.forEach(function(a){
    var o = document.createElement('option'); o.value = a; o.textContent = a + (a===1?' ambiente':' ambientes'); sel.appendChild(o);
  });
  locSel.addEventListener('change', function(e){ setZone(e.target.value); });
  sel.addEventListener('change', function(e){ state.amb = e.target.value; renderAnimated(); });
  document.getElementById('f-apto').addEventListener('change', function(e){ state.apto = e.target.checked; renderAnimated(); });
  document.getElementById('f-bc').addEventListener('change', function(e){ state.bc = e.target.checked; renderAnimated(); });
  // Pasar el mouse por una tarjeta ilumina su grupo en el mapa
  var grid = document.getElementById('propGrid');
  grid.addEventListener('mouseover', function(e){
    var c = e.target.closest && e.target.closest('.prop-card');
    mapHint(c ? c.dataset.group : null);
  });
  grid.addEventListener('mouseleave', function(){ mapHint(null); });
}
// «Apto crédito» solo aplica a operaciones de venta; en Alquiler lo
// ocultamos para no confundir (y limpiamos el filtro si estaba activo).
function updateAptoVisibility(){
  var wrap = document.getElementById('f-apto-wrap');
  if(!wrap) return;
  var hide = state.tab === 'rent';
  wrap.classList.toggle('is-hidden', hide);
  if(hide && state.apto){
    state.apto = false;
    var chk = document.getElementById('f-apto');
    if(chk) chk.checked = false;
  }
}
function setPressed(el, on){ el.classList.toggle('active', on); el.setAttribute('aria-pressed', on ? 'true' : 'false'); }
function syncFilterUI(animate){
  document.querySelectorAll('.tab').forEach(function(b){ setPressed(b, b.dataset.tab === state.tab); });
  moveTabInd(!!animate);
  document.querySelectorAll('.hero-op').forEach(function(b){ b.setAttribute('aria-pressed', b.dataset.op === state.tab ? 'true' : 'false'); });
  document.querySelectorAll('.type-chip').forEach(function(b){ setPressed(b, b.dataset.type === state.type); });
  var all = document.getElementById('mapAll'); if(all) setPressed(all, state.loc === 'all');
  var locSel = document.getElementById('f-loc');
  if(!Array.prototype.some.call(locSel.options, function(o){ return o.value === state.loc; })) state.loc = 'all';
  locSel.value = state.loc;
  document.getElementById('f-amb').value = state.amb;
  document.getElementById('f-apto').checked = state.apto;
  document.getElementById('f-bc').checked = state.bc;
  updateAptoVisibility();
}
function resetFilters(){
  state = Object.assign({}, DEFAULT_STATE);
  syncFilterUI(true);
  renderAnimated();
}
function clearFilter(key){
  state[key] = DEFAULT_STATE[key];
  syncFilterUI(true);
  renderAnimated();
}
function priceLine(p){
  if(!p.priceFmt) return '';
  return p.priceFmt + (p.priceSuf ? '<span>'+p.priceSuf+'</span>' : '');
}
function specsLine(p){
  var parts = [];
  if(p.ambientes) parts.push(p.ambientes + ' amb.');
  if(p.dormitorios) parts.push(p.dormitorios + ' dorm.');
  if(p.banos) parts.push(p.banos + ' baño' + (p.banos>1?'s':''));
  if(p.cocheras) parts.push(p.cocheras + ' coch.');
  return parts.join(' · ');
}
var lastFiltered = [];
function renderAll(){
  safe(fillOpCounts, 'cantidades de Comprar y Alquilar');
  var filtered = PROPERTIES.filter(function(p){ return matchesFilters(p); });
  lastFiltered = filtered;
  var total = availableProps().length;
  safe(function(){ renderPropGrid(filtered); }, 'grilla de propiedades');
  safe(function(){
    var fc = document.getElementById('f-count');
    var txt = filtered.length === 1 ? '1 propiedad' : filtered.length + ' propiedades';
    var html = '<b>'+txt+'</b>' + (filtered.length !== total ? ' de ' + total + ' disponibles' : ' disponibles');
    if(fc.innerHTML && fc.innerHTML !== html && !REDUCE_MOTION){ fc.classList.remove('bump'); void fc.offsetWidth; fc.classList.add('bump'); }
    fc.innerHTML = html;
  }, 'contador');
  safe(updateFacetCounts, 'conteos de los filtros');
  safe(renderActiveFilters, 'resumen de filtros');
  safe(renderMap, 'marcadores del mapa');
  safe(saveFilters, 'guardar filtros');
}
// Conteos «en vivo»: cada opción muestra cuántas propiedades disponibles
// daría combinada con el resto de los filtros actuales.
function updateFacetCounts(){
  var byZone = countByZone(), byType = countBy('type', 'type');
  var zoneTotal = 0; PROPERTIES.forEach(function(p){ if(matchesFilters(p,'loc')) zoneTotal++; });
  var typeTotal = 0; Object.keys(byType).forEach(function(k){ typeTotal += byType[k]; });
  document.querySelectorAll('#f-loc option').forEach(function(o){
    var n = o.value === 'all' ? zoneTotal : (byZone[o.value] || 0);
    o.textContent = (o.value === 'all' ? '📍 Todas las zonas' : (o.dataset.child ? '   ↳ ' : '') + zoneLabel(o.value)) + ' (' + n + ')';
  });
  document.querySelectorAll('.type-chip').forEach(function(b){
    var t = b.dataset.type, n = t === 'all' ? typeTotal : (byType[t] || 0);
    b.querySelector('.tc-n').textContent = n;
    b.disabled = n === 0 && state.type !== t;
  });
}

// ── Lista / Mapa en celular (en compu se ven lado a lado) ──
function setCatView(view){
  var split = document.getElementById('catSplit');
  if(!split) return;
  split.dataset.view = view;
  document.querySelectorAll('.vs-btn').forEach(function(b){ setPressed(b, b.dataset.view === view); });
  if(view === 'map'){
    ensureMap();
    if(MAP.map) setTimeout(function(){ MAP.map.invalidateSize(); fitMapToSelection(false); }, 60);
    var vs = document.querySelector('.view-switch');
    if(vs && vs.getBoundingClientRect().top > innerHeight * .45) split.scrollIntoView({behavior: REDUCE_MOTION ? 'auto' : 'smooth', block:'start'});
  }
}

// ════════════════════════════════════════════════════════════════════
//  MAPA SATELITAL (Leaflet + agrupado de marcadores)
//  · Proveedor: Esri (World Imagery para satélite, con capas de nombres
//    de localidades y de calles/avenidas; World Street Map para «Calles»).
//    Funciona en un sitio estático, sin clave, con atribución visible.
//  · Ubicaciones: ninguna propiedad del catálogo tiene hoy la dirección
//    exacta verificada (approxLocation:false + lat/lng). Por eso se agrupa
//    por zona: el círculo es el centro aproximado de las propiedades de esa
//    zona y se rotula «Ubicación aproximada». Si en properties.js se carga
//    una dirección exacta verificada, esa propiedad aparece sola con su pin.
//  · Los barrios cerrados van cada uno en su barrio (centro del barrio
//    según OpenStreetMap), también como ubicación aproximada.
//  · Se carga recién cuando está por verse. Si falla, el listado sigue.
// ════════════════════════════════════════════════════════════════════
var MAP = { map:null, cluster:null, layers:{}, markers:{}, exact:{}, circles:null, loading:false, failed:false, lastLoc:null, groups:null };
var LEAFLET_SRC = {
  css: ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.css','sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H'],
  css2:['https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css','sha384-pmjIAcz2bAn0xukfxADbZIb3t8oRT9Sv0rvO+BR5Csr6Dhqq+nZs59P0pPKQJkEV'],
  js:  ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.js','sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH'],
  js2: ['https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js','sha384-eXVCORTRlv4FUUgS/xmOyr66XBVraen8ATNLMESp92FKXLAMiKkerixTiBvXriZr']
};
// Estaciones de tren (OpenStreetMap, railway=station) como referencia
var STATIONS = [
  ['Merlo', -34.66445, -58.72788], ['San Antonio de Padua', -34.66551, -58.69848], ['Ituzaingó', -34.65952, -58.66588],
  ['Paso del Rey', -34.65822, -58.76207], ['Moreno', -34.65051, -58.78962], ['Francisco Álvarez', -34.63224, -58.85528],
  ['Libertad', -34.69216, -58.68648]
];
// Centro de cada barrio cerrado (OpenStreetMap). Es el barrio, no el lote.
var GROUP_CENTERS = {
  'Barrio cerrado|Terravista': {lat:-34.59316, lng:-58.91308, radius:900},
  'Barrio cerrado|Country Banco Provincia': {lat:-34.60674, lng:-58.84980, radius:700}
};
function hasExactLocation(p){ return p.approxLocation === false && typeof p.lat === 'number' && typeof p.lng === 'number'; }

function setupLazyMap(){
  var host = document.querySelector('.cat-map');
  if(!host) return;
  if(!('IntersectionObserver' in window)){ ensureMap(); return; }
  var io = new IntersectionObserver(function(en){
    if(en.some(function(e){ return e.isIntersecting; })){ io.disconnect(); ensureMap(); }
  }, {rootMargin:'600px 0px'});
  io.observe(host);
}
function loadAsset(tag, src){
  return new Promise(function(res, rej){
    var el = document.createElement(tag);
    if(tag === 'link'){ el.rel = 'stylesheet'; el.href = src[0]; } else { el.src = src[0]; }
    el.integrity = src[1]; el.crossOrigin = 'anonymous';
    el.onload = res; el.onerror = rej;
    document.head.appendChild(el);
  });
}
function mapStatus(msg, isError){
  var st = document.getElementById('mapStatus');
  if(!st) return;
  st.hidden = !msg;
  st.innerHTML = msg || '';
  st.classList.toggle('is-error', !!isError);
}
function ensureMap(){
  if(MAP.map || MAP.loading || MAP.failed) return;
  MAP.loading = true;
  var timeout = setTimeout(function(){ if(!MAP.map) failMap(); }, 12000);
  Promise.all([loadAsset('link', LEAFLET_SRC.css), loadAsset('link', LEAFLET_SRC.css2), loadAsset('script', LEAFLET_SRC.js)])
    .then(function(){ return loadAsset('script', LEAFLET_SRC.js2); })
    .then(function(){ clearTimeout(timeout); if(!MAP.failed) initMap(); })
    .catch(function(){ clearTimeout(timeout); failMap(); });
}
function failMap(){
  MAP.failed = true; MAP.loading = false;
  mapStatus('No pudimos cargar el mapa en este momento.<br>El listado y los filtros siguen funcionando con normalidad.', true);
}
function buildGroups(){
  var groups = {};
  availableProps().forEach(function(p){
    if(hasExactLocation(p)) return;
    var k = groupKey(p);
    var g = groups[k] || (groups[k] = {key:k, ids:[], pts:[]});
    g.ids.push(p.id);
    if(typeof p.lat === 'number' && typeof p.lng === 'number') g.pts.push(L.latLng(p.lat, p.lng));
  });
  Object.keys(groups).forEach(function(k){
    var g = groups[k], c = GROUP_CENTERS[k];
    if(c){ g.center = L.latLng(c.lat, c.lng); g.radius = c.radius; return; }
    if(!g.pts.length){ g.center = null; return; }
    var lat = 0, lng = 0;
    g.pts.forEach(function(pt){ lat += pt.lat; lng += pt.lng; });
    g.center = L.latLng(lat / g.pts.length, lng / g.pts.length);
    var r = 0; g.pts.forEach(function(pt){ r = Math.max(r, g.center.distanceTo(pt)); });
    g.radius = Math.min(2500, Math.max(450, r + 250));
  });
  return groups;
}
function initMap(){
  MAP.loading = false;
  var el = document.getElementById('leafletMap');
  var map = L.map(el, {zoomControl:false, scrollWheelZoom:false, tap:true, attributionControl:true, minZoom:10, maxZoom:18});
  map.setView([-34.655,-58.76], 12);
  L.control.zoom({position:'bottomright', zoomInTitle:'Acercar', zoomOutTitle:'Alejar'}).addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
  // La rueda del mouse solo hace zoom después de tocar el mapa (así no
  // «atrapa» el scroll de la página al pasar por encima).
  map.on('click focus', function(){ map.scrollWheelZoom.enable(); });
  el.addEventListener('mouseleave', function(){ map.scrollWheelZoom.disable(); });

  var esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  var tileErrors = 0, tileOk = 0;
  function tl(path, opts){
    var t = L.tileLayer(esri + path + '/MapServer/tile/{z}/{y}/{x}', Object.assign({maxZoom:18}, opts || {}));
    t.on('tileerror', function(){ tileErrors++; if(tileErrors > 8 && !tileOk) mapStatus('El mapa no está cargando. Probá cambiar entre «Mapa» y «Satélite» o seguí con el listado.', true); });
    t.on('tileload', function(){ tileOk++; if(tileOk === 1) mapStatus(''); });
    return t;
  }
  MAP.layers.sat = L.layerGroup([
    tl('World_Imagery', {attribution:'Imágenes © Esri, Maxar, Earthstar Geographics y la comunidad GIS'}),
    tl('Reference/World_Transportation', {opacity:.9}),
    tl('Reference/World_Boundaries_and_Places', {attribution:'Nombres y calles © Esri, HERE, Garmin, © colaboradores de OpenStreetMap'})
  ]);
  // «Mapa»: callejero claro estilo Google (OpenStreetMap, sin clave; el tono se suaviza por CSS)
  MAP.layers.streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, className:'tiles-streets',
    attribution:'© colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'});
  MAP.layers.streets.on('tileerror', function(){ tileErrors++; if(tileErrors > 8 && !tileOk) mapStatus('El mapa no está cargando. Probá con «Satélite» o seguí con el listado.', true); });
  MAP.layers.streets.on('tileload', function(){ tileOk++; if(tileOk === 1) mapStatus(''); });
  MAP.layers.streets.addTo(map);
  el.classList.add('is-streets');

  // Estaciones de tren
  map.createPane('stations'); map.getPane('stations').style.zIndex = 450;
  var st = L.layerGroup();
  STATIONS.forEach(function(s){
    L.circleMarker([s[1], s[2]], {pane:'stations', radius:5, color:'#152970', weight:2, fillColor:'#fff', fillOpacity:1, interactive:false})
      .bindTooltip('🚆 Est. ' + s[0], {permanent:true, direction:'right', offset:[6,0], className:'st-lbl', pane:'stations'}).addTo(st);
  });
  st.addTo(map);
  st.getLayers()[0] && map.attributionControl.addAttribution('Estaciones © colaboradores de OpenStreetMap');
  function zoomClass(){ el.classList.toggle('z-far', map.getZoom() < 12); }
  map.on('zoomend', zoomClass);

  MAP.cluster = L.markerClusterGroup({
    maxClusterRadius: function(){ return innerWidth < 700 ? 75 : 55; }, showCoverageOnHover:false, spiderfyOnMaxZoom:true, disableClusteringAtZoom:15,
    iconCreateFunction: function(cl){
      var n = 0; cl.getAllChildMarkers().forEach(function(m){ n += m.options.count || 0; });
      return L.divIcon({className:'mk-cluster-wrap', html:'<div class="mk-cluster"><b>'+n+'</b></div>', iconSize:[48,48]});
    }
  });
  map.addLayer(MAP.cluster);
  MAP.circles = L.layerGroup().addTo(map);
  MAP.map = map;
  MAP.groups = buildGroups();

  // Un marcador por grupo de zona (persistente: solo se actualiza)
  Object.keys(MAP.groups).forEach(function(k){
    var g = MAP.groups[k];
    if(!g.center) return;
    var m = L.marker(g.center, {count:0, keyboard:true, riseOnHover:true});
    m.on('click', function(){ onGroupClick(k); });
    MAP.markers[k] = m;
  });
  // Propiedades con dirección exacta verificada (hoy ninguna)
  availableProps().filter(hasExactLocation).forEach(function(p){
    var m = L.marker([p.lat, p.lng], {count:1, keyboard:true, title:p.title});
    m.on('click', function(){ openPropPopup(p, m.getLatLng(), false); });
    MAP.exact[p.id] = m;
  });
  zoomClass();
  MAP.lastLoc = null;
  renderMap();
  mapStatus('');
}
function groupIcon(k, n, state2){
  var lbl = zoneLabel(k);
  // Pin rojo tipo Google con la cantidad adentro; la punta marca el centro de la zona
  return L.divIcon({className:'mk-zone-wrap', iconSize:[38,50], iconAnchor:[19,48],
    html:'<div class="mk-zone '+state2+'"><svg class="mk-pin" viewBox="0 0 38 50" aria-hidden="true"><path d="M19 1C9.1 1 1 9 1 18.8 1 31.6 19 49 19 49s18-17.4 18-30.2C37 9 28.9 1 19 1z"/></svg><b>'+n+'</b><span class="mk-lbl">'+esc(lbl)+'<small>Ubicación aproximada</small></span></div>'});
}
// Actualiza el mapa con el estado actual: mismos filtros que el listado.
function renderMap(){
  if(!MAP.map) return;
  var counts = {};
  PROPERTIES.forEach(function(p){ if(matchesFilters(p, 'loc') && !hasExactLocation(p)){ var k = groupKey(p); counts[k] = (counts[k]||0) + 1; } });
  var hasSel = state.loc !== 'all';
  var toAdd = [], toRemove = [];
  Object.keys(MAP.markers).forEach(function(k){
    var m = MAP.markers[k], n = counts[k] || 0;
    var g = MAP.groups[k];
    var selected = hasSel && g.ids.some(function(id){ var p = PROPERTIES.find(function(x){ return x.id === id; }); return p && locMatches(p, state.loc); });
    m.options.count = n;
    m.options.title = zoneLabel(k) + ': ' + n + (n===1?' propiedad':' propiedades') + ' (ubicación aproximada)';
    m.setIcon(groupIcon(k, n, selected ? 'is-sel' : (hasSel ? 'is-dim' : '')));
    if(m._icon) m._icon.setAttribute('aria-label', m.options.title);
    if(n > 0 && !MAP.cluster.hasLayer(m)) toAdd.push(m);
    if(n === 0 && MAP.cluster.hasLayer(m)) toRemove.push(m);
  });
  Object.keys(MAP.exact).forEach(function(id){
    var p = PROPERTIES.find(function(x){ return x.id === id; }), m = MAP.exact[id];
    var ok = matchesFilters(p);
    if(ok && !MAP.cluster.hasLayer(m)) toAdd.push(m);
    if(!ok && MAP.cluster.hasLayer(m)) toRemove.push(m);
  });
  MAP.cluster.removeLayers(toRemove);
  MAP.cluster.addLayers(toAdd);
  if(MAP.cluster._topClusterLevel) MAP.cluster.refreshClusters();
  // Zona destacada: círculo rojo punteado
  MAP.circles.clearLayers();
  if(hasSel){
    Object.keys(MAP.groups).forEach(function(k){
      var g = MAP.groups[k];
      if(!g.center || !(k === state.loc || k.split('|')[0] === state.loc)) return;
      L.circle(g.center, {radius:g.radius, color:'#D90429', weight:2, dashArray:'6 6', fillColor:'#D90429', fillOpacity:.1, interactive:false, className:'zone-ring'}).addTo(MAP.circles);
    });
  }
  var info = document.getElementById('mapInfo');
  if(info){
    var n = lastFiltered.length;
    info.innerHTML = '<b>' + n + (n===1?' propiedad':' propiedades') + '</b> · ' + (hasSel ? esc(zoneLabel(state.loc)) : 'Todas las zonas');
  }
  MAP.counts = counts;
  // Reencuadra cuando cambia la zona o el conjunto de zonas con resultados
  var sig = state.loc + '|' + Object.keys(counts).filter(function(k){ return counts[k] > 0; }).sort().join(',');
  if(MAP.lastLoc !== sig){ MAP.lastLoc = sig; fitMapToSelection(!!MAP.fitted); MAP.fitted = true; }
}
function fitMapToSelection(animate){
  if(!MAP.map) return;
  var pts = [];
  Object.keys(MAP.groups).forEach(function(k){
    var g = MAP.groups[k];
    if(!g.center) return;
    var inZone = state.loc === 'all' || k === state.loc || k.split('|')[0] === state.loc;
    if(inZone && (!MAP.counts || MAP.counts[k] > 0 || state.loc !== 'all')){
      pts.push(g.center.toBounds(g.radius * 2));
    }
  });
  Object.keys(MAP.exact).forEach(function(id){
    var p = PROPERTIES.find(function(x){ return x.id === id; });
    if(locMatches(p, state.loc)) pts.push(MAP.exact[id].getLatLng().toBounds(400));
  });
  if(!pts.length) return;
  var b = pts[0]; pts.slice(1).forEach(function(x){ b = b.extend(x); });
  var opts = {padding:[30,30], maxZoom:15};
  if(animate && !REDUCE_MOTION){
    MAP.map.once('moveend', function(){ setTimeout(function(){ MAP.map.fire('moveend'); }, 30); });
    MAP.map.flyToBounds(b, Object.assign({duration:.8}, opts));
  }
  else { MAP.map.fitBounds(b, opts); setTimeout(function(){ MAP.map.invalidateSize(); MAP.map.fire('moveend'); }, 60); }
}
function onGroupClick(k){
  var g = MAP.groups[k];
  var ids = g.ids.filter(function(id){ var p = PROPERTIES.find(function(x){ return x.id === id; }); return matchesFilters(p, 'loc'); });
  setZone(k);
  if(ids.length === 1){
    openPropPopup(PROPERTIES.find(function(x){ return x.id === ids[0]; }), g.center, true);
  } else {
    var html = '<div class="mp-zone"><b>'+esc(zoneLabel(k))+'</b><span>'+ids.length+' propiedades con los filtros actuales</span>'+
      '<small>📍 Ubicación aproximada: el círculo marca la zona, no las direcciones.</small>'+
      '<button type="button" onclick="verZonaEnLista()">Ver en el listado →</button></div>';
    L.popup({className:'mp-popup', offset:[0,-40], autoPanPadding:[20,20]}).setLatLng(g.center).setContent(html).openOn(MAP.map);
  }
}
function verZonaEnLista(){
  if(MAP.map) MAP.map.closePopup();
  setCatView('list');
  goTo('catalogo');
}
function openPropPopup(p, latlng, approx){
  var price = (p.priceIsConsultar || !p.priceFmt || /consultar/i.test(p.priceFmt)) ? 'Consultar' : priceLine(p);
  var html = '<div class="mp-card">'+
    '<img src="'+p.imgs[0]+'" alt="" width="240" height="150">'+
    '<div class="mp-body">'+
      '<span class="mp-op mp-'+p.op+'">'+(p.op==='rent'?'Alquiler':'Venta')+'</span>'+
      '<b class="mp-title">'+esc(p.title)+'</b>'+
      '<span class="mp-price">'+price+'</span>'+
      (approx ? '<small>📍 Ubicación aproximada · '+esc(zoneLabel(groupKey(p)))+'</small>' : '<small>📍 '+esc(p.addr||'')+'</small>')+
      '<button type="button" class="mp-btn" onclick="openFicha(\''+p.id+'\')">Ver propiedad →</button>'+
    '</div></div>';
  L.popup({className:'mp-popup', offset:[0,-40], maxWidth:260, minWidth:240, autoPanPadding:[20,20]}).setLatLng(latlng).setContent(html).openOn(MAP.map);
}
function setMapLayer(which){
  document.querySelectorAll('.ml-btn').forEach(function(b){ setPressed(b, b.dataset.layer === which); });
  if(!MAP.map) return;
  ['sat','streets'].forEach(function(k){ if(MAP.map.hasLayer(MAP.layers[k])) MAP.map.removeLayer(MAP.layers[k]); });
  MAP.layers[which].addTo(MAP.map);
  document.getElementById('leafletMap').classList.toggle('is-streets', which === 'streets');
}
function mapHint(group){
  Object.keys(MAP.markers).forEach(function(k){
    var ic = MAP.markers[k]._icon; if(ic) ic.classList.toggle('hint', k === group);
  });
}
// Resumen de filtros activos («Alquiler × Locales × Merlo Centro ×»)
function renderActiveFilters(){
  var el = document.getElementById('fActive');
  var items = [];
  if(state.tab !== 'all') items.push(['tab', state.tab === 'rent' ? 'Alquiler' : 'Venta']);
  if(state.type !== 'all') items.push(['type', typeLabel(state.type)]);
  if(state.loc !== 'all') items.push(['loc', zoneLabel(state.loc)]);
  if(state.amb !== 'all') items.push(['amb', state.amb + ' amb.']);
  if(state.apto) items.push(['apto', 'Apto crédito']);
  if(state.bc) items.push(['bc', 'Countries y barrios cerrados']);
  el.innerHTML = items.map(function(it){
    return '<button type="button" class="fa-chip" onclick="clearFilter(\''+it[0]+'\')" aria-label="Quitar filtro '+esc(it[1])+'">'+it[1]+' <span aria-hidden="true">×</span></button>';
  }).join('');
  document.getElementById('fReset').hidden = !items.length;
}
// Los filtros se recuerdan durante la visita (sessionStorage): si la
// persona vuelve de WhatsApp o recarga, sigue donde estaba. El scroll lo
// restaura el navegador; la ficha es un modal, así que al cerrarla el
// listado queda exactamente igual.
function saveFilters(){ try{ sessionStorage.setItem('massucoFiltros', JSON.stringify(state)); }catch(e){} }
function restoreFilters(){
  try{
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if(!nav || (nav.type !== 'reload' && nav.type !== 'back_forward')) return;
    var saved = JSON.parse(sessionStorage.getItem('massucoFiltros') || 'null');
    if(saved) state = Object.assign({}, DEFAULT_STATE, saved);
    if(state.tab === 'private') state.tab = 'all';
  }catch(e){}
}
// Las elegidas ("orden": 1, 2, 3…) van primero; el resto, como está en properties.js
function sortForGrid(list){
  return list.map(function(p, i){ return {p:p, i:i}; }).sort(function(a, b){
    return ((a.p.orden || 1e4) - (b.p.orden || 1e4)) || (a.i - b.i);
  }).map(function(x){ return x.p; });
}
function renderPropGrid(filtered){
  var grid = document.getElementById('propGrid');
  filtered = sortForGrid(filtered);
  if(!filtered.length){
    grid.innerHTML = '<div class="no-results">No hay propiedades disponibles con esa combinación.<br><button type="button" class="f-reset" onclick="resetFilters()">Limpiar filtros</button> o '+
      '<a href="https://wa.me/'+WA_NUMBER+'" target="_blank" rel="noopener noreferrer" style="color:var(--blue);font-weight:700;">Consultanos por WhatsApp →</a></div>';
    return;
  }
  grid.innerHTML = filtered.map(function(p){ return propCardHTML(p); }).join('');
  safe(observePropCards, 'entrada escalonada de las tarjetas');
}
// Tarjeta de propiedad: la misma en el listado y en Destacadas.
// `src` (opcional) elige otra foto que la portada.
function propCardHTML(p, src){
    var avail = isAvailable(p);
    var obColor = p.op==='rent' ? 'var(--red)' : 'var(--blue)';
    var obText = p.status ? (p.status==='vendida'?'Vendido':'Alquilado') : (p.op==='rent'?'Alquiler':'Venta');
    var obBg = p.status ? 'var(--deep)' : obColor;
    return '<article class="prop-card'+(avail?'':' inactive')+'" data-loc="'+esc(p.loc)+'" data-group="'+esc(groupKey(p))+'" tabindex="0" role="button" aria-label="Ver ficha de '+p.title.replace(/"/g,'&quot;')+'" '+
      'onclick="openFichaFromCard(this,\''+p.id+'\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();openFichaFromCard(this,\''+p.id+'\');}">'+
      '<div class="pc-ph"><span class="pc-ob" style="background:'+obBg+';">'+obText+'</span><img src="'+(src || p.imgs[0])+'"'+(p.encuadre && (!src || src === p.imgs[0]) ? ' style="object-position:'+p.encuadre+'"' : '')+' alt="" loading="lazy" decoding="async">'+
        (avail && diferencial(p) ? '<span class="pc-dif">'+esc(diferencial(p))+'</span>' : '')+
        '<span class="pc-cta" aria-hidden="true">Ver propiedad <i>→</i></span>'+
      '</div>'+
      '<div class="pc-body">'+
        '<div class="pc-loc">'+p.loc+' · '+p.type+'</div>'+
        '<div class="pc-title">'+p.title+'</div>'+
        '<div class="pc-specs">'+specsLine(p)+'</div>'+
        '<div class="pc-price"'+(p.status?' style="text-decoration:line-through;opacity:.6;"':'')+'>'+priceLine(p)+'</div>'+
        (p.aptoCredito ? '<div class="pc-apto">✓ Apta crédito</div>' : '')+
        '<div class="pc-more" aria-hidden="true">Ver propiedad <i>→</i></div>'+
      '</div>'+
    '</article>';
}
// Diferencial concreto de cada tarjeta: sale de sus características reales
// ("feats"), eligiendo la que más vende según esta prioridad.
var DIF_RULES = [
  [/piscina|pileta/i, '🏊'], [/a estrenar/i, '✨'], [/country|barrio cerrado/i, '🌳'],
  [/vista|terraza|solarium/i, '☀️'], [/quincho|parrilla/i, '🔥'], [/parque|jard[ií]n/i, '🌿'],
  [/hidromasaje|jacuzzi|suite/i, '🛁'], [/balc[oó]n/i, '🌤️'], [/cochera|garage/i, '🚗'],
  [/m² cubiertos|planta libre|naves?|lote/i, '📐'], [/luminoso|al frente|guardilla/i, '💡']
];
function diferencial(p){
  var feats = (p.feats || []).filter(function(f){ return !/contrato|ajuste|apto cr[eé]dito|acepta|no apto|gas natural/i.test(f); });
  for(var r = 0; r < DIF_RULES.length; r++){
    for(var i = 0; i < feats.length; i++){
      if(DIF_RULES[r][0].test(feats[i])) return DIF_RULES[r][1] + ' ' + feats[i];
    }
  }
  return feats[0] || '';
}
function openFichaFromCard(card, id){
  // Respuesta inmediata al toque/clic y la ficha abre sin esperar.
  card.classList.add('is-opening');
  setTimeout(function(){ card.classList.remove('is-opening'); }, 160);
  openFicha(id);
}

// ── Entrada escalonada: cada tarjeta aparece (sube + fundido) recién
// cuando entra en pantalla, con un pequeño desfase entre las que entran
// juntas. Se re-aplica en cada render (los filtros cambian el DOM). ──
var propCardObserver = null;
function observePropCards(){
  var cards = document.querySelectorAll('.prop-card');
  if(REDUCE_MOTION || !('IntersectionObserver' in window)) return;
  if(!propCardObserver){
    propCardObserver = new IntersectionObserver(function(entries){
      var n = 0;
      entries.forEach(function(en){
        if(!en.isIntersecting) return;
        var c = en.target;
        c.style.setProperty('--d', Math.min(n++, 6) * 0.07 + 's');
        c.classList.remove('pending');
        c.classList.add('enter');
        propCardObserver.unobserve(c);
      });
    }, {threshold:.12, rootMargin:'0px 0px -30px 0px'});
  }
  propCardObserver.disconnect();
  cards.forEach(function(c){ c.classList.add('pending'); propCardObserver.observe(c); });
}

// ════════════════════════════════════════════════════════════════════
//  3. SERVICIOS — selector (desktop) / acordeón (mobile)
//  Texto verbatim del sitio real. "action" define a dónde lleva cada
//  botón: filtrar el catálogo, abrir la tasación o abrir WhatsApp con
//  el servicio elegido en el mensaje.
// ════════════════════════════════════════════════════════════════════
var SERVICES = [
  { icon:'🏡', title:'Venta de propiedades',
    desc:'Te asesoramos en cada paso para vender al mejor precio y en el menor tiempo posible. Tasamos, fotografiamos y publicamos en los principales portales inmobiliarios.',
    action:{type:'tasacion', label:'Solicitar tasación para vender →'} },
  { icon:'🔑', title:'Alquileres residenciales',
    desc:'Búsqueda de propiedades, redacción de contratos, gestión de garantías y seguimiento durante todo el período de alquiler.',
    action:{type:'filter', label:'Ver propiedades en alquiler →', tab:'rent'} },
  { icon:'📋', title:'Tasaciones',
    desc:'Realizamos informes de tasación profesionales con datos comparables reales del mercado de Merlo y zona oeste.',
    action:{type:'tasacion', label:'Solicitar tasación →'} },
  { icon:'🤝', title:'Asesoramiento inmobiliario',
    desc:'Te orientamos antes, durante y después de cada operación. Contamos con abogado y contador en el equipo para que avances con seguridad.',
    action:{type:'wa', label:'Consultar por WhatsApp →', msg:'Hola! Me gustaría recibir asesoramiento inmobiliario.'} },
  { icon:'🏢', title:'Inmuebles comerciales',
    desc:'Locales, oficinas y galpones para venta o alquiler. Conocemos el mercado comercial de Merlo y te ayudamos a encontrar el espacio ideal para tu negocio.',
    action:{type:'wa', label:'Consultar por WhatsApp →', msg:'Hola! Me gustaría consultar sobre inmuebles comerciales (locales, oficinas o galpones).'} },
  { icon:'📊', title:'Administración de alquileres',
    desc:'Nos ocupamos de las cobranzas, ajustes contractuales, expensas y gestión administrativa para que solo te preocupés por tu inversión.',
    action:{type:'wa', label:'Consultar por WhatsApp →', msg:'Hola! Me gustaría consultar sobre administración de alquileres.'} }
];
var srvActiveIdx = 0;
function setupServices(){
  var list = document.getElementById('srvList');
  var panels = document.getElementById('srvPanels');
  var acc = document.getElementById('srvAccordion');
  if(!list || !panels || !acc) return;

  list.innerHTML = SERVICES.map(function(s, i){
    return '<button class="srv-btn'+(i===0?' active':'')+'" data-i="'+i+'" onclick="selectService('+i+')">'+
      '<span class="ic">'+s.icon+'</span><span>'+s.title+'</span></button>';
  }).join('');

  panels.innerHTML = SERVICES.map(function(s, i){
    return '<div class="srv-panel'+(i===0?' active':'')+'" data-i="'+i+'">'+
      '<div class="srv-panel-title">'+s.icon+' '+s.title+'</div>'+
      '<p class="srv-panel-desc">'+s.desc+'</p>'+
      serviceActionHtml(s, i)+
    '</div>';
  }).join('');

  acc.innerHTML = SERVICES.map(function(s, i){
    return '<div class="srv-acc-item" id="srv-acc-'+i+'">'+
      '<button class="srv-acc-head" onclick="toggleServiceAcc('+i+')" aria-expanded="false">'+
        '<span>'+s.icon+' '+s.title+'</span><span aria-hidden="true">＋</span>'+
      '</button>'+
      '<div class="srv-acc-body">'+
        '<p class="srv-acc-desc">'+s.desc+'</p>'+
        serviceActionHtml(s, i)+
      '</div>'+
    '</div>';
  }).join('');
}
function serviceActionHtml(s, i){
  var a = s.action;
  if(a.type === 'tasacion'){
    return '<button class="btn-red srv-action" onclick="openTasacion()">'+a.label+'</button>';
  }
  if(a.type === 'filter'){
    return '<button class="btn-ghost srv-action" onclick="goServiceFilter('+i+')">'+a.label+'</button>';
  }
  var href = 'https://wa.me/'+WA_NUMBER+'?text='+encodeURIComponent(a.msg);
  return '<a class="btn-wa srv-action" href="'+href+'" target="_blank" rel="noopener noreferrer">'+a.label+'</a>';
}
function selectService(i){
  srvActiveIdx = i;
  document.querySelectorAll('.srv-btn').forEach(function(b,idx){ b.classList.toggle('active', idx===i); });
  document.querySelectorAll('.srv-panel').forEach(function(p,idx){ p.classList.toggle('active', idx===i); });
}
function toggleServiceAcc(i){
  var item = document.getElementById('srv-acc-'+i);
  var wasOpen = item.classList.contains('open');
  document.querySelectorAll('.srv-acc-item').forEach(function(it){
    it.classList.remove('open');
    it.querySelector('.srv-acc-head').setAttribute('aria-expanded','false');
  });
  if(!wasOpen){
    item.classList.add('open');
    item.querySelector('.srv-acc-head').setAttribute('aria-expanded','true');
  }
}
function goServiceFilter(i){
  var s = SERVICES[i];
  verCatalogo({op: s.action.tab});
}

// ════════════════════════════════════════════════════════════════════
//  FICHA (modal de detalle, con URL compartible ?prop=)
// ════════════════════════════════════════════════════════════════════
var fichaOpener = null;
function openFicha(id, fromLoad){
  var p = PROPERTIES.find(function(x){return x.id===id;});
  if(!p) return;
  if(!document.getElementById('fichaOv').classList.contains('open')) fichaOpener = document.activeElement;
  curFichaId = id; curImgIdx = 0;
  var ov = document.getElementById('fichaOv');
  ov.classList.remove('settled');
  renderFichaBody(p);
  ov.scrollTop = 0;
  ov.classList.add('open');
  lockScroll();
  setupFichaGallery(p);
  // Tras la entrada, la foto principal deja de animarse para que el
  // cambio entre fotos use solo la transición de la galería.
  clearTimeout(openFicha._t);
  openFicha._t = setTimeout(function(){ ov.classList.add('settled'); }, 1150);
  var closeBtn = ov.querySelector('.ficha-close');
  if(closeBtn) closeBtn.focus({preventScroll:true});
  if(!fromLoad){
    rememberPos();
    var url = location.pathname + '?prop=' + id + location.hash;
    history.pushState({prop:id, view:curView}, '', url);
  }
}
function priceRows(p){
  var tag = p.op==='rent' ? 'Alquiler' : 'Venta';
  var color = p.op==='rent' ? 'var(--red)' : 'var(--blue)';
  return '<div class="ficha-price-line"><span class="ficha-price-tag" style="background:'+color+';">'+tag+'</span><span class="ficha-price">'+priceLine(p)+'</span></div>';
}
// ════════════════════════════════════════════════════════════════════
//  UBICACIÓN EN LA FICHA — mapa de Google Maps (embed, sin clave)
//  · Con "lat"/"lng" exactos (sin "approxLocation"): pin en ese punto.
//  · Con dirección con número: se busca esa dirección publicada.
//  · Sin número (barrio cerrado, etc.): se muestra la zona aproximada.
// ════════════════════════════════════════════════════════════════════
function fichaCity(loc){
  var l = (loc || '').toLowerCase();
  if(/terravista/.test(l)) return 'General Rodríguez, Buenos Aires';
  if(/banco provincia/.test(l)) return 'Francisco Álvarez, Moreno, Buenos Aires';
  if(/ituzaing/.test(l)) return 'Ituzaingó, Buenos Aires';
  if(/moreno/.test(l)) return 'Moreno, Buenos Aires';
  if(/álvarez|alvarez/.test(l)) return 'Francisco Álvarez, Moreno, Buenos Aires';
  if(/padua/.test(l)) return 'San Antonio de Padua, Buenos Aires';
  if(/libertad/.test(l)) return 'Libertad, Merlo, Buenos Aires';
  if(/parque san mart/.test(l)) return 'Parque San Martín, Merlo, Buenos Aires';
  return 'Merlo, Buenos Aires';
}
function fichaPlace(p){
  var addr = (p.addr || '').split(/,?\s+entre\s+|,\s*(?:esquina|esq\.)\s+/i)[0].trim();
  if(p.lat && p.lng && !p.approxLocation) return {q:p.lat+','+p.lng, z:16, exact:true, label:addr || p.loc};
  if(/\d/.test(addr)) return {q:addr+', '+fichaCity(p.loc)+', Argentina', z:16, exact:true, label:addr+', '+p.loc};
  if(p.lat && p.lng) return {q:p.lat+','+p.lng, z:14, exact:false, label:(addr || p.loc)};
  var name = addr.replace(/^barrio\s+cerrado\s+/i, 'Barrio ');
  return {q:(name ? name+', ' : '')+fichaCity(addr+' '+p.loc)+', Argentina', z:14, exact:false, label:(addr || p.loc)};
}
function fichaMapHtml(p){
  var pl = fichaPlace(p), q = encodeURIComponent(pl.q);
  return '<section class="ficha-map fi" style="--i:12" aria-label="Ubicación">'+
    '<h2 class="fm-title">Ubicación</h2>'+
    '<div class="fm-addr">📍 '+esc(pl.label)+'</div>'+
    '<div class="fm-frame"><iframe src="https://www.google.com/maps?q='+q+'&z='+pl.z+'&hl=es&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa: '+esc(pl.label)+'"></iframe></div>'+
    '<a class="fm-open" href="https://www.google.com/maps/search/?api=1&query='+q+'" target="_blank" rel="noopener noreferrer">Ver en Google Maps <span aria-hidden="true">↗</span></a>'+
    '<p class="fm-note">'+(pl.exact ? 'Ubicación según la dirección publicada. Confirmá el punto exacto al coordinar la visita.' : 'Zona aproximada: la dirección exacta te la pasamos al coordinar la visita.')+'</p>'+
  '</section>';
}
function renderFichaBody(p){
  var box = document.getElementById('fichaBox');
  var specs = [
    p.ambientes ? [p.ambientes,'Ambientes'] : null,
    p.dormitorios ? [p.dormitorios,'Dormitorios'] : null,
    p.banos ? [p.banos,'Baños'] : null,
    p.cocheras ? [p.cocheras,'Cocheras'] : null,
    p.superficieCubiertaM2 ? [p.superficieCubiertaM2+' m²','Sup. cubierta'] : null,
    p.antiguedad ? [p.antiguedad,'Años'] : null
  ].filter(Boolean);
  var many = p.imgs.length > 1;
  var fi = 0; // orden de entrada escalonada
  function F(){ return ' fi" style="--i:'+(fi++)+'"'; }
  box.setAttribute('aria-label', p.title);
  box.innerHTML =
    '<div class="ficha-gal">'+
      '<button class="ficha-close" onclick="closeFicha()" aria-label="Cerrar ficha">✕</button>'+
      '<button class="ficha-share" onclick="shareFicha(\''+p.id+'\')" title="Compartir" aria-label="Compartir ficha">🔗</button>'+
      '<div class="fg-track" id="fgTrack" tabindex="0" aria-label="Fotos de la propiedad (deslizá para ver más)">'+
        p.imgs.map(function(src, i){
          return '<div class="fg-slide'+(i===0?' is-current':'')+'"><img src="'+src+'" alt="Foto '+(i+1)+' de '+p.imgs.length+'"'+(i>1?' loading="lazy"':'')+' decoding="async" draggable="false"></div>';
        }).join('')+
      '</div>'+
      (many ? '<button class="ficha-gal-nav ficha-gal-prev" onclick="fichaNav(-1)" aria-label="Foto anterior" disabled>‹</button><button class="ficha-gal-nav ficha-gal-next" onclick="fichaNav(1)" aria-label="Foto siguiente">›</button>' : '')+
      (many ? '<div class="fg-dots" id="fgDots" aria-hidden="true">'+p.imgs.map(function(_,i){return '<span'+(i===0?' class="on"':'')+'></span>';}).join('')+'</div>' : '')+
      (many ? '<div class="ficha-gal-ctr" id="fichaCtr" aria-live="polite">1 / '+p.imgs.length+'</div>' : '')+
    '</div>'+
    '<div class="ficha-body">'+
      '<div class="fb-main">'+
        (p.status ? '<div class="status-banner'+F()+'>✓ '+(p.status==='vendida'?'VENDIDO':'ALQUILADO')+'</div>' : '')+
        '<div class="ficha-loc'+F()+'>📍 '+p.loc+' · '+p.type+'</div>'+
        '<h1 class="ficha-title'+F()+'>'+p.title+'</h1>'+
        '<div class="ficha-addr'+F()+'>'+(p.addr||'')+'</div>'+
        (specs.length ? '<div class="ficha-specs">'+specs.map(function(s){return '<div class="fs-item'+F()+'><div class="fs-v">'+s[0]+'</div><div class="fs-l">'+s[1]+'</div></div>';}).join('')+'</div>' : '')+
        '<p class="ficha-desc'+F()+'>'+(p.desc||'')+'</p>'+
        (p.feats && p.feats.length ? '<div class="ficha-feats'+F()+'>'+p.feats.map(function(f){return '<span class="ff-chip">'+f+'</span>';}).join('')+'</div>' : '')+
        fichaMapHtml(p)+
      '</div>'+
      '<div class="fb-side">'+
        '<div class="ficha-price-row'+F()+(p.status?' style="text-decoration:line-through;opacity:.55;"':'')+'>'+priceRows(p)+(p.expensas?'<div class="ficha-exp">'+p.expensas+'</div>':'')+'</div>'+
        '<div class="ficha-ctas'+F()+'>'+
          '<a class="btn-wa" href="'+waLinkFor(p)+'" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" fill="white" width="16" height="16"><path d="'+WA_ICON_PATH+'"/></svg> Consultar por WhatsApp</a>'+
          '<button class="fc-share" onclick="shareFicha(\''+p.id+'\')">🔗 Compartir</button>'+
        '</div>'+
        '<div class="ficha-ref'+F()+'>Ref. '+p.id+' · el mensaje de WhatsApp ya incluye esta referencia</div>'+
      '</div>'+
    '</div>';
}
// Desliza un carril de fotos hasta `left` arrancando en el acto (frena al
// final). Reemplaza al scroll suave del navegador, que en Safari tarda en
// empezar. Si se vuelve a tocar en el medio, sigue desde donde está.
function glideTo(track, left, done){
  glideStop(track);
  var from = track.scrollLeft, dist = left - from, ms = 280, t0 = performance.now(), g = {};
  track._glide = g;
  track.classList.add('is-gliding');
  function end(){ if(track._glide !== g) return; track.scrollLeft = left; glideStop(track); if(done) done(); }
  if(REDUCE_MOTION || Math.abs(dist) < 1){ end(); return; }
  g.timer = setTimeout(end, ms + 120); // por si la pestaña está en segundo plano
  (function step(){
    if(track._glide !== g) return;
    var t = Math.min(1, (performance.now() - t0) / ms);
    if(t >= 1){ end(); return; }
    track.scrollLeft = from + dist * (1 - Math.pow(1 - t, 3));
    g.raf = requestAnimationFrame(step);
  })();
}
function glideStop(track){
  var g = track._glide;
  if(g){ clearTimeout(g.timer); cancelAnimationFrame(g.raf); }
  track._glide = null;
  track.classList.remove('is-gliding');
}
// Fondo difuminado de cada foto: se calcula una sola vez, en chiquito, y
// queda como imagen fija. Así no hay que recalcular el desenfoque al pasar.
// Safari puede avisar que la foto cargó antes de tenerla decodificada: en
// ese caso la copia sale vacía (fondo negro), así que se reintenta.
function paintBackdrop(img, source, tries){
  var slide = img.parentNode;
  tries = tries || 0;
  if(!slide || slide._bd || !img.naturalWidth) return;
  source = source || img;
  try{
    var w = 12, h = Math.max(4, Math.round(12 * img.naturalHeight / img.naturalWidth)), src = source, c, x;
    for(var k = 0; k < 4; k++){
      c = document.createElement('canvas'); c.width = w; c.height = h;
      x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(src, 0, 0, w, h);
      src = c; w *= 2; h *= 2;
    }
    if(x.getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] < 250){
      if(tries < 8) setTimeout(function(){ retryBackdrop(img, tries + 1); }, 60 * (tries + 1));
      return;
    }
    x.fillStyle = 'rgba(13,16,32,.45)'; x.fillRect(0, 0, c.width, c.height);
    slide.style.setProperty('--fg-bg', 'url(' + c.toDataURL('image/jpeg', .8) + ')');
    slide._bd = true;
  }catch(e){}
}
function retryBackdrop(img, tries){
  if(!img.isConnected) return; // la ficha ya se cerró
  var copy = new Image();
  copy.decoding = 'sync';
  copy.onload = function(){
    var go = function(){ paintBackdrop(img, copy, tries); };
    if(copy.decode) copy.decode().then(go, go); else go();
  };
  copy.src = img.currentSrc || img.src;
}
function watchBackdrops(track){
  track.querySelectorAll('img').forEach(function(img){
    var go = function(){ paintBackdrop(img); };
    var ready = function(){ if(img.decode) img.decode().then(go, go); else go(); };
    if(img.complete && img.naturalWidth) ready();
    else img.addEventListener('load', ready, {once:true});
  });
}
// Galería: el carril usa scroll-snap, así que se recorre con el dedo de
// forma nativa (fluida en celular). Acá solo sincronizamos el contador,
// los puntitos, las flechas y la foto "actual" mientras se desliza.
function setupFichaGallery(p){
  var track = document.getElementById('fgTrack');
  if(!track) return;
  var slides = track.querySelectorAll('.fg-slide');
  var dots = document.querySelectorAll('#fgDots span');
  var ctr = document.getElementById('fichaCtr');
  var prev = document.querySelector('.ficha-gal-prev'), next = document.querySelector('.ficha-gal-next');
  var ticking = false;
  watchBackdrops(track);
  function sync(){
    ticking = false;
    if(track._glide) return; // las flechas ya marcaron la foto de destino
    var w = track.clientWidth || 1;
    setCurrent(Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / w))));
  }
  function setCurrent(i){
    if(i === curImgIdx && slides[i].classList.contains('is-current')) return;
    curImgIdx = i;
    slides.forEach(function(s, k){ s.classList.toggle('is-current', k === i); });
    dots.forEach(function(d, k){ d.classList.toggle('on', k === i); });
    if(ctr) ctr.textContent = (i + 1) + ' / ' + slides.length;
    if(prev) prev.disabled = i === 0;
    if(next) next.disabled = i === slides.length - 1;
    preload(i);
  }
  // Deja listas las dos fotos siguientes y la anterior
  function preload(i){
    [i + 1, i + 2, i - 1].forEach(function(k){
      var im = slides[k] && slides[k].querySelector('img');
      if(im && im.loading !== 'eager'){ im.loading = 'eager'; if(im.decode) im.decode().catch(function(){}); }
    });
  }
  // Cada toque cuenta: el destino se marca al instante, sin esperar a que
  // termine de deslizarse la foto anterior.
  fichaGoTo = function(i){
    i = Math.max(0, Math.min(slides.length - 1, i));
    document.getElementById('fichaOv').classList.add('settled'); // corta el efecto de apertura
    setCurrent(i);
    glideTo(track, i * track.clientWidth, sync);
  };
  ['wheel','touchstart'].forEach(function(ev){ track.addEventListener(ev, function(){ if(track._glide) glideStop(track); }, {passive:true}); });
  preload(0);
  track.addEventListener('scroll', function(){ if(!ticking){ ticking = true; requestAnimationFrame(sync); } }, {passive:true});
  track.scrollLeft = 0;
  // En la computadora también se puede arrastrar la foto con el mouse,
  // igual que con el dedo en el celular (al soltar, se acomoda en la foto
  // más cercana en la dirección del arrastre).
  if(slides.length > 1){
    var drag = null;
    track.addEventListener('pointerdown', function(e){
      if(e.pointerType !== 'mouse' || e.button !== 0) return;
      glideStop(track);
      drag = {x:e.clientX, left:track.scrollLeft, start:curImgIdx, moved:false};
      track.classList.add('is-dragging');
      try{ track.setPointerCapture(e.pointerId); }catch(err){}
    });
    track.addEventListener('pointermove', function(e){
      if(!drag) return;
      var dx = e.clientX - drag.x;
      if(Math.abs(dx) > 4) drag.moved = true;
      track.scrollLeft = drag.left - dx;
    });
    function endDrag(e){
      if(!drag) return;
      var dx = e.clientX - drag.x, w = track.clientWidth || 1;
      var target = drag.start;
      if(dx < -w * 0.12) target = drag.start + 1;
      else if(dx > w * 0.12) target = drag.start - 1;
      target = Math.max(0, Math.min(slides.length - 1, target));
      var moved = drag.moved;
      drag = null;
      track.classList.remove('is-dragging');
      fichaGoTo(target);
      if(moved){ track.addEventListener('click', function(ev){ ev.preventDefault(); ev.stopPropagation(); }, {capture:true, once:true}); }
    }
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
  }
}
// WhatsApp desde una ficha: el mensaje siempre lleva la referencia de la
// propiedad (y el link a su ficha cuando el sitio está publicado), así
// la inmobiliaria sabe enseguida por cuál consultan. Es un link común:
// abre WhatsApp al instante, sin esperar ninguna animación.
function waLinkFor(p){
  var base = '';
  try{ if(p.wa) base = new URL(p.wa).searchParams.get('text') || ''; }catch(e){}
  if(!base){
    base = 'Hola, vi en su web la propiedad en ' + (p.op==='rent'?'alquiler':'venta') + ': ' + p.title + (p.addr ? ' (' + p.addr + ')' : '') + '. Me gustaría recibir más información.';
  }
  var msg = base + '\n\nRef.: ' + p.id;
  if(/^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname)){
    msg += '\n' + location.origin + location.pathname + '?prop=' + p.id;
  }
  return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg);
}
var WA_ICON_PATH = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z';
var fichaGoTo = null;
function fichaNav(dir){
  if(fichaGoTo && document.getElementById('fgTrack')) fichaGoTo(curImgIdx + dir);
}
// Al cerrar la ficha no se pierde ni la posición de scroll ni los
// filtros: la ficha es un modal superpuesto, nunca una navegación, así
// que la página de atrás queda exactamente como estaba.
function closeFicha(skipHistory){
  document.getElementById('fichaOv').classList.remove('open');
  unlockScroll();
  curFichaId = null;
  // Volvemos el foco a la tarjeta de origen: filtros y posición del
  // listado quedan como estaban (la ficha es un modal, no una página).
  if(fichaOpener && document.contains(fichaOpener) && fichaOpener.focus){ fichaOpener.focus({preventScroll:true}); }
  fichaOpener = null;
  if(!skipHistory && location.search.indexOf('prop=') !== -1){
    history.pushState({view:curView}, '', viewUrl(curView || 'inicio'));
  }
}
function shareFicha(id){
  var p = PROPERTIES.find(function(x){return x.id===id;});
  var url = location.origin + location.pathname + '?prop=' + id;
  var text = p ? p.title + ' — ' + url : url;
  if(navigator.share){
    navigator.share({title: p ? p.title : 'Massuco Inmobiliaria', text: text, url: url}).catch(function(){});
  } else if(navigator.clipboard){
    navigator.clipboard.writeText(url).then(function(){
      alert('Link copiado. Pegalo en WhatsApp o Instagram para compartir esta propiedad.');
    }).catch(function(){ prompt('Copiá este link:', url); });
  } else {
    prompt('Copiá este link:', url);
  }
}
window.addEventListener('popstate', function(){
  var params = new URLSearchParams(location.search);
  var p = params.get('prop');
  if(p){ openFicha(p, true); }
  else if(curFichaId){ closeFicha(true); }
});

// ── SCROLL LOCK (compartido ficha / tasación) ──
function lockScroll(){ document.documentElement.style.overflow='hidden'; document.body.style.overflow='hidden'; }
function unlockScroll(){ document.documentElement.style.overflow=''; document.body.style.overflow=''; }

// ════════════════════════════════════════════════════════════════════
//  TASACIÓN (modal) — prepara el mensaje de WhatsApp para que la
//  persona lo revise y lo envíe ella misma (no se envía solo).
// ════════════════════════════════════════════════════════════════════
function openTasacion(){
  closeMenuNow();
  var tov = document.getElementById('tas-overlay');
  tov.classList.add('open');
  tov.scrollTop = 0;
  lockScroll();
  var first = document.getElementById('tas-nombre');
  if(first) setTimeout(function(){ first.focus({preventScroll:true}); }, 60);
}
function closeTasacion(){
  document.getElementById('tas-overlay').classList.remove('open');
  if(!document.getElementById('fichaOv').classList.contains('open')) unlockScroll();
}
function enviarTasacion(){
  var nombre = document.getElementById('tas-nombre').value.trim();
  var tipo   = document.getElementById('tas-tipo').value;
  var dir    = document.getElementById('tas-dir').value.trim();
  var sup    = document.getElementById('tas-sup').value.trim();
  var amb    = document.getElementById('tas-amb').value;
  var motivo = document.getElementById('tas-motivo').value;
  var extra  = document.getElementById('tas-extra').value.trim();
  var err    = document.getElementById('tas-err');
  if(!nombre || !tipo || !dir){
    err.style.display = 'block';
    err.textContent = 'Por favor completá tu nombre, el tipo de propiedad y la dirección o zona.';
    return;
  }
  err.style.display = 'none';
  var msg = 'Hola! Quiero solicitar una tasación:\n\n';
  msg += '👤 Nombre: ' + nombre + '\n';
  msg += '🏠 Tipo: ' + tipo + '\n';
  msg += '📍 Dirección / zona: ' + dir + '\n';
  if(sup)    msg += '📐 Superficie: ' + sup + '\n';
  if(amb)    msg += '🛋 Ambientes: ' + amb + '\n';
  if(motivo) msg += '🎯 Motivo: ' + motivo + '\n';
  if(extra)  msg += '📝 Detalle: ' + extra + '\n';
  msg += '\nQuedo a disposición. ¡Gracias!';
  window.open('https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  showToast('Abriendo WhatsApp con tu pedido de tasación…');
  closeTasacion();
}

// ════════════════════════════════════════════════════════════════════
//  CONTACTO — arma el mensaje y lo deja listo en WhatsApp para enviar
// ════════════════════════════════════════════════════════════════════
function sendContact(){
  var nombre = document.getElementById('cName').value.trim();
  var msg = document.getElementById('cMsg').value.trim();
  var err = document.getElementById('cErr');
  if(!nombre || !msg){
    err.style.display = 'block';
    err.textContent = 'Completá tu nombre y tu consulta para poder escribirte por WhatsApp.';
    return;
  }
  err.style.display = 'none';
  var text = 'Hola! Soy ' + nombre + '.\n\n' + msg;
  window.open('https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
  showToast('Abriendo WhatsApp…');
}

// ── TECLADO (Escape cierra modales, flechas navegan la galería de la ficha) ──
// ════════════════════════════════════════════════════════════════════
//  VACACIONES — Complejo Ana del Mar
//  Para sumar o sacar fotos: editá VAC_FOTOS (archivos en
//  assets/vacaciones/ana-del-mar/). Si la lista queda vacía, la galería
//  se oculta sola. El mensaje de WhatsApp está en VAC_WA_MSG.
// ════════════════════════════════════════════════════════════════════
var VAC_DIR = 'assets/vacaciones/ana-del-mar/';
var VAC_WA_BUY_MSG = '¡Hola! Me interesa comprar un departamento en el Complejo Ana del Mar, en Mar de las Pampas. ¿Me pasan valores y disponibilidad? ¡Gracias!';
var VAC_WA_MSG = '¡Hola! Quería consultar por los departamentos del Complejo Ana del Mar, en Mar de las Pampas. ¡Gracias!';
var VAC_FOTOS = [
  ['pileta-exterior.jpg', 'Pileta descubierta con deck y reposeras'],
  ['pileta-cubierta.jpg', 'Pileta cubierta y climatizada'],
  ['balcon-vista-verde.jpg', 'Balcón con vista a los árboles'],
  ['living-comedor.jpg', 'Sala de estar y comedor'],
  ['comedor-cocina.jpg', 'Comedor abierto a la cocina'],
  ['living-tv.jpg', 'Living con ventanal'],
  ['barra-desayuno.jpg', 'Barra de desayuno'],
  ['cocina.jpg', 'Cocina equipada'],
  ['cocina-barra.jpg', 'Cocina y barra'],
  ['dormitorio-principal.jpg', 'Dormitorio principal con sommier queen size'],
  ['dormitorio-principal-placard.jpg', 'Dormitorio principal con placard'],
  ['segundo-dormitorio.jpg', 'Segundo dormitorio con dos sommiers de una plaza'],
  ['bano.jpg', 'Baño completo'],
  ['bano-2.jpg', 'Segundo baño completo'],
  ['estar.jpg', 'Rincón de estar'],
  ['parrilla.jpg', 'Parrilla en el balcón'],
  ['sala-pileta-cubierta.jpg', 'Sala junto a la pileta cubierta'],
  ['juegos-jardin.jpg', 'Jardín con juegos para chicos'],
  ['entrada-unidad.jpg', 'Entrada a un departamento'],
  ['edificio.jpg', 'Frente del complejo']
];
function setupVacaciones(){
  var href = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(VAC_WA_MSG);
  document.querySelectorAll('[data-vac-wa]').forEach(function(a){ a.href = href; });
  var hrefBuy = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(VAC_WA_BUY_MSG);
  document.querySelectorAll('[data-vac-buy]').forEach(function(a){ a.href = hrefBuy; });
  ['.vac-title','.vac-lead','.vac-chips','.vac-wa','.vac-buy','.vac-kicker'].forEach(function(s, i){
    var el = document.querySelector(s); if(el){ el.classList.add('reveal'); el.style.setProperty('--rd', (i * .08) + 's'); }
  });
  document.querySelectorAll('.vac-facts > li').forEach(function(li, i){ li.style.setProperty('--rd', (i * .07) + 's'); });

  var gal = document.getElementById('vacGal'), track = document.getElementById('vgTrack');
  if(!gal || !track || !VAC_FOTOS.length) return;
  track.innerHTML = VAC_FOTOS.map(function(f, i){
    return '<figure class="vg-slide" role="group" aria-label="Foto ' + (i + 1) + ' de ' + VAC_FOTOS.length + '">' +
      '<img src="' + VAC_DIR + f[0] + '" alt="' + f[1] + '" loading="lazy" decoding="async" width="1600" height="1200"' +
      ' onerror="this.closest(\'.vg-slide\').remove();vacGalSync();">' +
      '<figcaption>' + f[1] + '</figcaption></figure>';
  }).join('');
  gal.hidden = false;
  var prev = document.getElementById('vgPrev'), next = document.getElementById('vgNext'), count = document.getElementById('vgCount');
  function slides(){ return track.querySelectorAll('.vg-slide'); }
  function atEnd(){ return track.scrollLeft + track.clientWidth >= track.scrollWidth - 4; }
  var goal = null; // foto de destino mientras se desliza
  function cur(){
    if(goal !== null && track._glide) return goal;
    var s = slides(), x = track.scrollLeft, best = 0, d = Infinity;
    if(s.length && x > 4 && atEnd()) return s.length - 1;
    s.forEach(function(el, i){ var dd = Math.abs(el.offsetLeft - track.offsetLeft - x); if(dd < d){ d = dd; best = i; } });
    return best;
  }
  function go(i){
    var s = slides(); if(!s.length) return;
    i = Math.max(0, Math.min(s.length - 1, i));
    goal = i;
    [i + 1, i + 2].forEach(function(k){ var im = s[k] && s[k].querySelector('img'); if(im) im.loading = 'eager'; });
    glideTo(track, Math.min(s[i].offsetLeft - track.offsetLeft, track.scrollWidth - track.clientWidth), vacGalSync);
    vacGalSync();
  }
  watchBackdrops(track);
  ['wheel','touchstart'].forEach(function(ev){ track.addEventListener(ev, function(){ if(track._glide) glideStop(track); }, {passive:true}); });
  window.vacGalSync = function(){
    var s = slides();
    if(!s.length){ gal.hidden = true; return; }
    var i = cur();
    count.textContent = (i + 1) + ' / ' + s.length;
    prev.disabled = track.scrollLeft <= 4;
    next.disabled = atEnd();
  };
  prev.addEventListener('click', function(){ go(cur() - 1); });
  next.addEventListener('click', function(){ go(cur() + 1); });
  track.addEventListener('keydown', function(e){
    if(e.key === 'ArrowRight'){ e.preventDefault(); go(cur() + 1); }
    else if(e.key === 'ArrowLeft'){ e.preventDefault(); go(cur() - 1); }
    else if(e.key === 'Home'){ e.preventDefault(); go(0); }
    else if(e.key === 'End'){ e.preventDefault(); go(slides().length - 1); }
  });
  // Con las flechas del teclado alcanza con tener la galería en pantalla
  // (sin hacer clic antes), salvo que haya una ventana abierta o se esté escribiendo.
  document.addEventListener('keydown', function(e){
    if(e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    if(e.target === track || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    if(document.querySelector('#fichaOv.open, #ownerOv.open, #tas-overlay.open, #mobileMenu.open')) return;
    var r = track.getBoundingClientRect();
    if(r.top > innerHeight * 0.75 || r.bottom < innerHeight * 0.25) return;
    e.preventDefault();
    go(cur() + (e.key === 'ArrowRight' ? 1 : -1));
  });
  // Con el mouse también se puede arrastrar, como en las fichas
  var drag = null;
  track.addEventListener('pointerdown', function(e){
    if(e.pointerType !== 'mouse' || e.button !== 0) return;
    var at = cur(); glideStop(track);
    drag = {x:e.clientX, left:track.scrollLeft, from:at, moved:false};
  });
  window.addEventListener('pointermove', function(e){
    if(!drag) return;
    var dx = e.clientX - drag.x;
    if(!drag.moved && Math.abs(dx) > 5){ drag.moved = true; track.classList.add('is-dragging'); }
    if(drag.moved){ track.scrollLeft = drag.left - dx; e.preventDefault(); }
  });
  window.addEventListener('pointerup', function(e){
    if(!drag) return;
    var d = drag; drag = null;
    if(!d.moved) return;
    track.classList.remove('is-dragging');
    var dx = e.clientX - d.x, th = track.clientWidth * 0.12;
    go(dx < -th ? d.from + 1 : dx > th ? d.from - 1 : d.from);
  });
  track.addEventListener('dragstart', function(e){ e.preventDefault(); });
  track.addEventListener('scroll', function(){ vacGalSync(); }, {passive:true});
  window.addEventListener('resize', vacGalSync);
  vacGalSync();
}

function setupKeys(){
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape'){
      if(document.getElementById('fichaOv').classList.contains('open')) closeFicha();
      else if(document.getElementById('ownerOv').classList.contains('open')) closeOwner();
      else if(document.getElementById('tas-overlay').classList.contains('open')) closeTasacion();
      else if(document.getElementById('mobileMenu').classList.contains('open')) toggleMenu(false);
    }
    if(document.getElementById('fichaOv').classList.contains('open')){
      if(e.key === 'ArrowRight') fichaNav(1);
      if(e.key === 'ArrowLeft') fichaNav(-1);
    }
  });
  // El swipe de la galería de la ficha es scroll nativo (scroll-snap):
  // no hace falta JS para el dedo.
}

// ── Aparición al entrar en pantalla para títulos, textos y bloques de
// Servicios, Nosotros y Contacto (el catálogo queda sin demoras, para
// que buscar sea ágil). Los hermanos dentro de una grilla se escalonan. ──
function setupAutoReveal(){
  var sel = ['#servicios .section-tag','#servicios .section-title','#servicios .section-desc','.srv-selector',
             '#nosotros .section-tag','#nosotros .section-title','.hist-card',
             '#propietarios .ow-tag','#propietarios .section-title','#contacto .section-tag','#contacto .section-title','#contacto .section-desc','.contact-map-wrap',
             '#propiedades .section-tag','#propiedades .section-title','#propiedades .section-desc'];
  document.querySelectorAll(sel.join(',')).forEach(function(el){ el.classList.add('reveal'); });
  ['.vals-grid','.diff-grid','.contact-grid'].forEach(function(g){
    document.querySelectorAll(g + ' > .reveal').forEach(function(el, i){ el.style.setProperty('--rd', (i * 0.08) + 's'); });
  });
}

// ── REVEAL AL SCROLLEAR (hero/zona/línea roja/timeline se concentran
// el movimiento acá: el resto de la página es scroll nativo sin más) ──
function setupReveal(){
  var els = document.querySelectorAll('.reveal, .reveal-photo');
  if(!('IntersectionObserver' in window) || REDUCE_MOTION){
    els.forEach(function(el){ el.classList.add('in'); });
    return;
  }
  var obs = new IntersectionObserver(function(entries){
    entries.forEach(function(en){ if(en.isIntersecting){ en.target.classList.add('in'); obs.unobserve(en.target); } });
  }, {threshold:.15});
  els.forEach(function(el){ obs.observe(el); });
}

// ── Texto de "Nuestra historia" (real, verbatim) resaltándose palabra
// por palabra a medida que se scrollea esa sección — mismo texto que
// ya está en el HTML, solo se envuelve cada palabra en un <span> para
// poder iluminarla progresivamente. Se desactiva por completo con
// prefers-reduced-motion, donde el texto queda totalmente legible. ──
var historiaWords = [];
var historiaEl = null;
var historiaTicking = false;
function wrapWordsInPlace(node){
  Array.prototype.slice.call(node.childNodes).forEach(function(child){
    if(child.nodeType === 3){ // texto
      var frag = document.createDocumentFragment();
      var parts = child.textContent.split(/(\s+)/);
      parts.forEach(function(tok){
        if(tok === '') return;
        if(/^\s+$/.test(tok)){ frag.appendChild(document.createTextNode(tok)); return; }
        var span = document.createElement('span');
        span.className = 'word';
        span.textContent = tok;
        frag.appendChild(span);
        historiaWords.push(span);
      });
      node.replaceChild(frag, child);
    } else if(child.nodeType === 1){
      // Elemento ya existente (ej. el <span class="name">Enrique Massuco</span>):
      // se trata como una sola unidad para no romper su estilo propio.
      child.classList.add('word');
      historiaWords.push(child);
    }
  });
}
function setupHistoriaReveal(){
  // El efecto de «iluminar palabras» va solo en la frase del cartel azul;
  // el texto de Nosotros queda siempre legible, sin efecto.
  historiaEl = document.querySelector('.hist-card');
  if(!historiaEl) return;
  if(REDUCE_MOTION || !('IntersectionObserver' in window)){ return; } // CSS deja el texto legible siempre
  historiaWords = [];
  historiaEl.querySelectorAll('.hist-t').forEach(wrapWordsInPlace);
  if(!historiaWords.length) return;
  historiaEl.classList.add('historia-anim');
  window.addEventListener('scroll', onHistoriaScroll, {passive:true});
  onHistoriaScroll();
}
function onHistoriaScroll(){
  if(historiaTicking) return;
  historiaTicking = true;
  requestAnimationFrame(function(){
    historiaTicking = false;
    if(!historiaEl) return;
    var rect = historiaEl.getBoundingClientRect();
    var vh = window.innerHeight || 800;
    var start = vh * 0.95;              // la frase empieza a iluminarse al entrar
    var span = vh * 0.40 + rect.height; // y ya está completa al llegar a la mitad de la pantalla
    var progress = (start - rect.top) / span;
    progress = Math.max(0, Math.min(1, progress));
    var lit = Math.round(progress * historiaWords.length);
    for(var i=0;i<historiaWords.length;i++){
      historiaWords[i].classList.toggle('lit', i < lit);
    }
  });
}


// ════════════════════════════════════════════════════════════════════
//  RESPUESTA AL TOCAR WHATSAPP — aviso breve («Abriendo WhatsApp…»).
//  No frena nada: el link abre WhatsApp en el mismo toque.
// ════════════════════════════════════════════════════════════════════
var toastTimer = null;
function showToast(msg){
  var t = document.getElementById('toast');
  if(!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 2600);
}
function setupWaFeedback(){
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href*="wa.me/"]');
    if(!a) return;
    showToast(a.closest('.ficha-box') ? 'Abriendo WhatsApp con la referencia de esta propiedad…' : 'Abriendo WhatsApp…');
  });
}

// ════════════════════════════════════════════════════════════════════
//  PROPIETARIOS — «Quiero vender o alquilar mi propiedad»
//  Arma un mensaje ordenado para el WhatsApp oficial. El sitio es
//  estático (wa.me, sin servicio de carga): las fotos NUNCA se suben;
//  se previsualizan acá, se pueden quitar, descargar o compartir, y la
//  persona las adjunta en el chat. Nada se envía solo.
// ════════════════════════════════════════════════════════════════════
var ownerPhotos = [];   // {id, file, url}
var ownerPhotoSeq = 0;
var ownerOpener = null;
var MAX_OWNER_PHOTOS = 20;
// Campos que se muestran según el tipo de inmueble
var OWNER_FIELDS = {
  'Casa':['sup-cub','sup-ter','amb','estado'], 'PH':['sup-cub','sup-ter','amb','estado'], 'Dúplex':['sup-cub','sup-ter','amb','estado'],
  'Departamento':['sup-cub','amb','estado'], 'Oficina':['sup-cub','amb','estado'],
  'Local comercial':['sup-cub','estado'], 'Galpón / Depósito':['sup-cub','sup-ter','estado'],
  'Terreno / Lote':['sup-ter'], 'Otro':['sup-cub','sup-ter','amb','estado'], '':[]
};
function setupOwnerForm(){
  var dl = document.getElementById('ow-loc-list');
  if(!dl) return;
  var locs = ['Merlo','Moreno','San Antonio de Padua','Ituzaingó','Parque San Martín','Libertad','Francisco Álvarez','General Rodríguez','Mariano Acosta','Pontevedra'];
  dl.innerHTML = locs.map(function(l){ return '<option value="'+l+'">'; }).join('');
  updateOwnerFields();
  try{
    var probe = new File([''], 'x.jpg', {type:'image/jpeg'});
    document.getElementById('owShareBtn').hidden = !(navigator.canShare && navigator.canShare({files:[probe]}));
  }catch(e){}
  document.getElementById('ownerForm').addEventListener('input', function(e){
    var f = e.target.closest('.is-invalid') || e.target; f.classList && f.classList.remove('is-invalid');
    var pills = e.target.closest('.ow-pills'); if(pills) pills.classList.remove('is-invalid');
  });
}
function openOwner(btn){
  ownerOpener = btn || document.activeElement;
  if(btn && btn.classList && !REDUCE_MOTION){ btn.classList.remove('is-picking'); void btn.offsetWidth; btn.classList.add('is-picking'); }
  closeMenuNow();
  var ov = document.getElementById('ownerOv');
  ov.classList.add('open');
  ov.scrollTop = 0;
  lockScroll();
  setTimeout(function(){ var f = document.getElementById('ow-nombre'); if(f) f.focus({preventScroll:true}); }, 80);
}
function closeOwner(){
  document.getElementById('ownerOv').classList.remove('open');
  if(!document.getElementById('fichaOv').classList.contains('open')) unlockScroll();
  if(ownerOpener && document.contains(ownerOpener) && ownerOpener.focus) ownerOpener.focus({preventScroll:true});
}
function updateOwnerFields(){
  var tipo = document.getElementById('ow-tipo').value;
  var show = OWNER_FIELDS[tipo] || OWNER_FIELDS['Otro'];
  document.querySelectorAll('#ow-detalles [data-show]').forEach(function(el){ el.hidden = show.indexOf(el.dataset.show) === -1; });
  document.getElementById('ow-detalles').hidden = !show.length;
  document.getElementById('ow-otro-wrap').hidden = tipo !== 'Otro';
  document.getElementById('ow-sup-ter-lbl').textContent = tipo === 'Terreno / Lote' ? 'Superficie del lote (m²)' : 'Sup. del terreno (m²)';
}
function addOwnerPhotos(files){
  var added = 0, skipped = 0;
  Array.prototype.forEach.call(files || [], function(f){
    if(!/^image\//.test(f.type)){ skipped++; return; }
    if(ownerPhotos.length >= MAX_OWNER_PHOTOS){ skipped++; return; }
    ownerPhotos.push({id: ++ownerPhotoSeq, file: f, url: URL.createObjectURL(f)});
    added++;
  });
  renderOwnerPhotos(true);
  if(skipped) showToast(skipped + (skipped===1?' archivo no se agregó':' archivos no se agregaron') + ' (solo imágenes, hasta ' + MAX_OWNER_PHOTOS + ').');
}
function removeOwnerPhoto(id){
  var el = document.querySelector('.ow-thumb[data-id="'+id+'"]');
  function done(){
    var i = ownerPhotos.findIndex(function(p){ return p.id === id; });
    if(i > -1){ URL.revokeObjectURL(ownerPhotos[i].url); ownerPhotos.splice(i, 1); }
    renderOwnerPhotos(false);
    var next = document.querySelector('.ow-thumb-x') || document.getElementById('ow-fotos');
    if(next) next.focus({preventScroll:true});
  }
  if(el && !REDUCE_MOTION){ el.classList.add('leaving'); setTimeout(done, 200); } else done();
}
function renderOwnerPhotos(animateNew){
  var wrap = document.getElementById('owThumbs');
  var known = {};
  wrap.querySelectorAll('.ow-thumb').forEach(function(t){ known[t.dataset.id] = true; });
  wrap.innerHTML = ownerPhotos.map(function(p, i){
    var isNew = animateNew && !known[p.id];
    return '<figure class="ow-thumb'+(isNew?' new':'')+'" data-id="'+p.id+'" style="--d:'+(isNew ? (i % 6) * 0.05 : 0)+'s">'+
      '<img src="'+p.url+'" alt="Foto seleccionada '+(i+1)+'">'+
      '<figcaption class="ow-thumb-ok">✓ Seleccionada</figcaption>'+
      '<button type="button" class="ow-thumb-x" onclick="removeOwnerPhoto('+p.id+')" aria-label="Quitar foto '+(i+1)+'">✕</button>'+
    '</figure>';
  }).join('');
  var n = ownerPhotos.length;
  document.getElementById('owPhotoActions').hidden = !n;
  document.getElementById('owPhotoN').textContent = n + (n===1?' foto seleccionada':' fotos seleccionadas') + ' · no se subieron a ningún lado';
  document.getElementById('owNote').innerHTML = n
    ? 'Se abre el WhatsApp oficial de Massuco con tus datos listos para enviar. <b>Las '+n+' fotos no viajan en el enlace:</b> adjuntalas en el chat con 📎' + (document.getElementById('owShareBtn').hidden ? '' : ' o usá «Compartir fotos»') + '. Si querés conservarlas juntas, tocá «Descargar fotos seleccionadas».'
    : 'Se abre el WhatsApp oficial de Massuco con tus datos en un mensaje listo para enviar.';
}
function downloadOwnerPhotos(){
  if(!ownerPhotos.length) return;
  ownerPhotos.forEach(function(p, i){
    setTimeout(function(){
      var a = document.createElement('a');
      a.href = p.url;
      a.download = 'massuco-propiedad-' + String(i+1).padStart(2,'0') + '-' + (p.file.name || 'foto.jpg');
      document.body.appendChild(a); a.click(); a.remove();
    }, i * 250);
  });
  showToast('Descargando ' + ownerPhotos.length + (ownerPhotos.length===1?' foto…':' fotos…'));
}
function shareOwnerPhotos(){
  var files = ownerPhotos.map(function(p){ return p.file; });
  if(!files.length || !navigator.share) return;
  navigator.share({files: files, title: 'Fotos de mi propiedad', text: 'Fotos de la propiedad para Massuco Inmobiliaria'}).catch(function(){});
}
function owVal(id){ var el = document.getElementById(id); return el && !el.closest('[hidden]') ? el.value.trim() : ''; }
function enviarOwner(e){
  if(e) e.preventDefault();
  var err = document.getElementById('ow-err');
  var bad = [];
  function need(id, ok){ var el = document.getElementById(id); var good = ok !== undefined ? ok : !!owVal(id); el.classList.toggle('is-invalid', !good); if(!good) bad.push(el); }
  need('ow-nombre');
  need('ow-tel', owVal('ow-tel').replace(/\D/g,'').length >= 8);
  var accionEl = document.querySelector('input[name="ow-accion"]:checked');
  var pills = document.querySelector('.ow-pills');
  pills.classList.toggle('is-invalid', !accionEl);
  if(!accionEl) bad.push(pills.querySelector('input'));
  need('ow-tipo');
  if(owVal('ow-tipo') === 'Otro') need('ow-otro');
  need('ow-loc');
  if(bad.length){
    err.style.display = 'block';
    err.textContent = 'Revisá los campos marcados: nombre, un teléfono válido, qué querés hacer, tipo de inmueble y localidad.';
    bad[0].focus();
    if(!REDUCE_MOTION){ err.classList.remove('shake'); void err.offsetWidth; err.classList.add('shake'); }
    return;
  }
  err.style.display = 'none';
  var accion = accionEl.value;
  var tipo = owVal('ow-tipo') === 'Otro' ? owVal('ow-otro') + ' (otro)' : owVal('ow-tipo');
  var L = [];
  L.push(accion === 'Recibir asesoramiento'
    ? 'Hola! Soy ' + owVal('ow-nombre') + '. Quisiera recibir asesoramiento sobre mi propiedad.'
    : 'Hola! Soy ' + owVal('ow-nombre') + '. Quiero ' + accion.toLowerCase() + ' mi propiedad y me gustaría que la evalúen para sumarla a su cartera.');
  L.push('');
  L.push('👤 Nombre: ' + owVal('ow-nombre'));
  L.push('📞 Teléfono: ' + owVal('ow-tel'));
  L.push('🎯 Quiero: ' + accion);
  L.push('🏠 Tipo de inmueble: ' + tipo);
  L.push('📍 Localidad: ' + owVal('ow-loc') + (owVal('ow-barrio') ? ' · Barrio: ' + owVal('ow-barrio') : ''));
  if(owVal('ow-dir')) L.push('🗺 Dirección: ' + owVal('ow-dir'));
  if(owVal('ow-sup-cub')) L.push('📐 Sup. cubierta: ' + owVal('ow-sup-cub') + ' m²');
  if(owVal('ow-sup-ter')) L.push('📐 ' + document.getElementById('ow-sup-ter-lbl').textContent.replace(' (m²)','') + ': ' + owVal('ow-sup-ter') + ' m²');
  if(owVal('ow-amb')) L.push('🛋 Ambientes: ' + owVal('ow-amb'));
  if(owVal('ow-estado')) L.push('🔧 Estado general: ' + owVal('ow-estado'));
  if(owVal('ow-precio')) L.push('💲 Precio pretendido: ' + owVal('ow-moneda') + ' ' + owVal('ow-precio'));
  if(owVal('ow-desc')){ L.push(''); L.push('📝 Cómo es la propiedad:'); L.push(owVal('ow-desc')); }
  L.push('');
  L.push(ownerPhotos.length
    ? '📷 Fotos: tengo ' + ownerPhotos.length + ' seleccionadas, las adjunto en este chat.'
    : '📷 Fotos: si las necesitan, se las envío por acá.');
  var url = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(L.join('\n'));
  window.open(url, '_blank', 'noopener');
  showToast(ownerPhotos.length ? 'Abriendo WhatsApp… acordate de adjuntar tus ' + ownerPhotos.length + ' fotos 📎' : 'Abriendo WhatsApp…');
  var note = document.getElementById('owNote');
  note.innerHTML = '✓ Abrimos WhatsApp con tu mensaje. ¿No se abrió? <a href="'+url+'" target="_blank" rel="noopener noreferrer">Tocá acá</a>.' +
    (ownerPhotos.length ? ' Tus fotos siguen seleccionadas acá por si querés descargarlas o compartirlas.' : '');
  note.classList.add('ok');
}
