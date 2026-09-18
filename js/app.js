// ═══════════════════════════════════════════════════════════════════
//  Massuco Inmobiliaria — lógica de la web
//  Secciones: scroll lock · tasación · datos · navegación · destacadas
//             filtros y listado · ficha (modal) · lightbox · swipe · menú
//             contacto · teclado · aparición al scrollear
// ═══════════════════════════════════════════════════════════════════

var WA_NUMBER = '5491160931103';
var PAGES = ['inicio','propiedades','servicios','nosotros','contacto'];
var PAGE_TITLES = {
  inicio:'Massuco Inmobiliaria — Familia y trayectoria desde 1967',
  propiedades:'Propiedades — Massuco Inmobiliaria',
  servicios:'Servicios — Massuco Inmobiliaria',
  nosotros:'Nosotros — Massuco Inmobiliaria',
  contacto:'Contacto — Massuco Inmobiliaria'
};
// Orden en que se muestran las zonas. Una zona nueva (que no esté acá) aparece igual, al final.
var ZONE_ORDER = ['Merlo Centro','Merlo Sur','Merlo Norte','San Antonio de Padua','Parque San Martín','Libertad','Ituzaingó Norte','Moreno','Barrio cerrado','Solar de Álvarez'];
var TYPE_ORDER = ['Casa','Departamento','PH','Dúplex','Galpón','Terreno','Local','Oficina'];
var PRIVATE_LOCS = ['Barrio cerrado','Solar de Álvarez'];

// ── SCROLL LOCK (compartido por modal / lightbox / tasación) ──
// Se tocan siempre html + body juntos, y siempre en pareja lock/unlock,
// para que nunca quede overflow:hidden pegado después de cerrar algo.
function lockScroll(){
  document.documentElement.style.overflow='hidden';
  document.body.style.overflow='hidden';
}
function unlockScroll(){
  document.documentElement.style.overflow='';
  document.body.style.overflow='';
}

// ── FOCO (accesibilidad): al abrir un modal el foco entra, al cerrarlo vuelve a donde estaba ──
var lastFocus = null;
function rememberFocus(){ lastFocus = document.activeElement; }
function restoreFocus(){
  if(lastFocus && document.contains(lastFocus) && lastFocus.focus){ try{ lastFocus.focus({preventScroll:true}); }catch(e){} }
  lastFocus = null;
}
// Mantiene el Tab dentro del diálogo abierto
function trapFocus(container, e){
  var f = container.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])');
  f = Array.prototype.filter.call(f, function(el){ return el.offsetParent !== null || el === document.activeElement; });
  if(!f.length) return;
  var first = f[0], last = f[f.length-1];
  if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
  else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
}

// ── TASACIÓN ──
function openTasacion(){
  rememberFocus();
  document.getElementById('tas-overlay').classList.add('open');
  lockScroll();
  var first = document.getElementById('tas-nombre');
  if(first) setTimeout(function(){ first.focus({preventScroll:true}); }, 60);
}
function closeTasacion(){
  document.getElementById('tas-overlay').classList.remove('open');
  // Si hay una ficha abierta debajo, el scroll sigue bloqueado
  if(!document.getElementById('modal').classList.contains('open')) unlockScroll();
  restoreFocus();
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
    err.textContent = 'Por favor completá tu nombre, el tipo de propiedad y la dirección.';
    return;
  }
  err.style.display = 'none';
  var msg = 'Hola! Quiero solicitar una tasación:\n\n';
  msg += '👤 Nombre: ' + nombre + '\n';
  msg += '🏠 Tipo: ' + tipo + '\n';
  msg += '📍 Dirección: ' + dir + '\n';
  if(sup)    msg += '📐 Superficie: ' + sup + '\n';
  if(amb)    msg += '🛋 Ambientes: ' + amb + '\n';
  if(motivo) msg += '🎯 Motivo: ' + motivo + '\n';
  if(extra)  msg += '📝 Detalle: ' + extra + '\n';
  msg += '\nQuedo a disposición. ¡Gracias!';
  window.open('https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  closeTasacion();
}

// ── DATA ──
var PROPS = [];
var curTab = 'all';
var curLbIdx = 0;
var lbImgs = [];

function isAvailable(c){ var s = c.dataset.status; return s !== 'alquilada' && s !== 'vendida'; }

// Load cards from DOM
document.addEventListener('DOMContentLoaded', function(){
  PROPS = Array.from(document.getElementById('cardPool').querySelectorAll('.card'));
  buildFilterOptions();
  initHero();
  renderFeatured();
  // Nota: renderProps() (la grilla completa de "Todas las propiedades", ~58
  // fichas agrupadas por zona) YA NO se arma acá. La página "Propiedades"
  // arranca oculta (.page sin "active"), así que construirla en este momento
  // sólo consume tiempo de CPU justo cuando el usuario recién entra a la web
  // e intenta hacer scroll por primera vez — eso es lo que causaba el
  // "scroll trabado al principio" en celulares. Ahora se arma recién cuando
  // el usuario entra a esa sección (ver activatePage()), de forma diferida.
  initSwipeNav(document.getElementById('mMainImg'), modalNav);
  initSwipeNav(document.getElementById('lbImg'), lbNav);
  initReveal(document);
  // Si se entra con un link tipo ...index.html#contacto, se abre esa sección
  var h = pageFromHash();
  if(h && h !== 'inicio') activatePage(h);
  updateCount();
});

// Las zonas y tipos del filtro se arman con lo que realmente hay cargado:
// si agregás una propiedad de una zona nueva, aparece sola en el filtro.
function buildFilterOptions(){
  fillSelect('fZone', uniqueValues('loc', ZONE_ORDER));
  fillSelect('fType', uniqueValues('type', TYPE_ORDER));
}
function uniqueValues(attr, order){
  var found = {};
  PROPS.forEach(function(c){ if(c.dataset[attr]) found[c.dataset[attr]] = true; });
  var known = order.filter(function(v){ return found[v]; });
  var extra = Object.keys(found).filter(function(v){ return order.indexOf(v) === -1; }).sort();
  return known.concat(extra);
}
function fillSelect(id, values){
  var sel = document.getElementById(id);
  if(!sel) return;
  var first = sel.options[0]; // "Todas las zonas" / "Cualquier tipo"
  sel.innerHTML = '';
  sel.appendChild(first);
  values.forEach(function(v){
    var o = document.createElement('option');
    o.textContent = v;
    sel.appendChild(o);
  });
}

function initHero(){
  var grid = document.getElementById('heroGrid');
  var count = document.getElementById('heroCount');
  // Solo mostrar propiedades disponibles (excluir vendidas/alquiladas) en hero + contador
  var disp = PROPS.filter(isAvailable);
  var shown = 0;
  for(var i=0;i<disp.length&&shown<4;i++){
    var img = disp[i].querySelector('.ci img');
    if(!img) continue;
    var loc = disp[i].dataset.loc;
    var d = disp[i].querySelector('.md');
    var price = d ? d.dataset.price + d.dataset.suf : '';
    var a = document.createElement('a');
    a.href='#propiedades';
    a.setAttribute('aria-label','Ver ficha: '+(d ? d.dataset.title : loc));
    a.innerHTML='<img src="'+img.src+'" alt="" loading="lazy" decoding="async"><div class="hero-grid-info"><div class="hero-grid-loc">'+loc+'</div><div class="hero-grid-price">'+price+'</div></div>';
    a.onclick=(function(card){ return function(e){ e.preventDefault(); openModal(card.querySelector('.ci')); }; })(disp[i]);
    grid.appendChild(a);
    shown++;
  }
  count.textContent = disp.length+' propiedades disponibles · Actualizado hoy';
}

/* ═══════════════════════════════════════════════════════════════════
   PROPIEDADES DESTACADAS (oportunidades dinámicas)
   ───────────────────────────────────────────────────────────────────
   Selecciona automáticamente entre 2 y 4 oportunidades reales del pool
   de propiedades cargadas. La sección se recalcula cada vez que carga
   la página, así que cuando una propiedad se vende/alquila o se agrega
   una nueva, la selección se actualiza sin tocar el código.

   Criterios de selección (en orden de prioridad):
   1) SOLO propiedades disponibles — se excluyen las marcadas como
      data-status="vendida" o data-status="alquilada".
   2) Prioridad manual — cualquier <article> con data-featured="true"
      aparece primero. Para destacar una propiedad, agregale ese atributo
      en el HTML del cardPool.
   3) Incorporación reciente — el resto se ordena tomando las últimas
      cargadas al pool (que están al final del array), asumiendo que son
      las más nuevas. Priorizamos así novedad y renovación del listado.

   Nunca inventamos precios, características ni descuentos: usamos los
   mismos datos de la card original (foto, precio, ambientes, etc.). Al
   hacer click, abre la ficha completa correspondiente vía openModal().
   ═══════════════════════════════════════════════════════════════════ */
function renderFeatured(){
  var grid = document.getElementById('featGrid');
  if(!grid) return;
  grid.innerHTML='';

  // 1) Filtrar solo disponibles
  var disponibles = PROPS.filter(isAvailable);

  // 2) Priorizadas manualmente (data-featured="true") primero
  var priorizadas = disponibles.filter(function(c){ return c.dataset.featured === 'true'; });

  // 3) El resto en orden de "recientes primero" (última cargada = primera mostrada)
  var recientes = disponibles
    .filter(function(c){ return c.dataset.featured !== 'true'; })
    .slice()
    .reverse();

  var seleccion = priorizadas.concat(recientes);

  // Mostrar entre 2 y 4 (target 4)
  var max = Math.min(4, seleccion.length);
  for(var i=0; i<max; i++){
    grid.appendChild(seleccion[i].cloneNode(true));
  }
  // rebind events on clones
  rebindCards(grid);
}

// Las fichas se clonan desde #cardPool: acá se les reconectan los clicks,
// se les da nombre accesible (alt de la foto) y se hacen operables con teclado.
function rebindCards(container){
  container.querySelectorAll('.card').forEach(function(card, i){
    var img = card.querySelector('.ci img');
    var title = card.querySelector('.ct');
    if(img && !img.getAttribute('alt')) img.setAttribute('alt', title ? title.textContent : '');
    if(img) img.decoding = 'async';
    if(!card.dataset.status){   // las vendidas/alquiladas ya tienen su propio estilo atenuado
      card.classList.add('reveal');
      card.style.setProperty('--d', Math.min(i % 4, 3) * 0.07 + 's');
    }
  });
  container.querySelectorAll('.ci').forEach(function(ci){
    if(!ci.querySelector('.md')) return;
    ci.onclick = function(){ openModal(ci); };
    if(!ci.closest('.card[data-status]')){
      ci.setAttribute('tabindex','0');
      ci.setAttribute('role','button');
      var t = ci.closest('.card').querySelector('.ct');
      ci.setAttribute('aria-label','Ver ficha completa: '+(t ? t.textContent : ''));
      ci.onkeydown = function(e){ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); openModal(ci); } };
    }
  });
  container.querySelectorAll('.cfl').forEach(function(btn){
    btn.onclick = function(){ openModal(btn.closest('.card').querySelector('.ci')); };
  });
  initReveal(container);
}

// ── PAGES ──
// Cada sección tiene su propia URL (#propiedades, #contacto…): funciona el botón "atrás",
// se puede compartir el link a una sección y al recargar se queda en la misma.
function pageFromHash(){
  var h = (location.hash || '').replace('#','');
  return PAGES.indexOf(h) !== -1 ? h : null;
}
function showPage(name){
  if(PAGES.indexOf(name) === -1) name = 'inicio';
  if(location.hash.replace('#','') !== name){
    location.hash = name;      // dispara "hashchange" → activatePage
    return;
  }
  activatePage(name);
}
window.addEventListener('hashchange', function(){
  var raw = location.hash.replace('#','');
  var h = pageFromHash();
  if(raw === '') activatePage('inicio');     // "atrás" hasta la primera entrada, sin hash
  else if(h) activatePage(h);                // hashes que no son secciones (ej: #contenido) se ignoran
});
function activatePage(name){
  var target = document.getElementById('page-'+name);
  if(!target) return;
  document.querySelectorAll('.page').forEach(function(p){ p.classList.remove('active'); });
  document.querySelectorAll('.hdr-nav a[id^="nav-"]').forEach(function(a){ a.classList.remove('active'); a.removeAttribute('aria-current'); });
  target.classList.add('active');
  var navEl = document.getElementById('nav-'+name);
  if(navEl){ navEl.classList.add('active'); navEl.setAttribute('aria-current','page'); }
  document.title = PAGE_TITLES[name] || PAGE_TITLES.inicio;
  toggleMenu(false);
  window.scrollTo({top:0,behavior:'instant'});
  initReveal(target);
  if(name==='propiedades'){
    // Se arma la grilla un frame después de pintar el cambio de página/scroll,
    // así el salto a "Propiedades" se siente instantáneo en vez de trabado
    // (armar ~58 fichas agrupadas por zona de una sola vez puede tardar lo
    // suficiente en un celular como para sentirse como que "no baja").
    requestAnimationFrame(function(){ requestAnimationFrame(applyFilters); });
  }
}

// ── TABS + FILTERS ──
function setTab(tab, btn){
  curTab = tab;
  document.querySelectorAll('.tab').forEach(function(t){ t.classList.remove('active'); t.setAttribute('aria-pressed','false'); });
  btn.classList.add('active');
  btn.setAttribute('aria-pressed','true');
  applyFilters();
}

function applyFilters(){
  var zone = document.getElementById('fZone').value;
  var type = document.getElementById('fType').value;
  PROPS.forEach(function(c){
    var show = true;
    var isPrivate = PRIVATE_LOCS.indexOf(c.dataset.loc) !== -1;
    if(curTab==='sale' && c.dataset.op!=='sale') show=false;
    if(curTab==='rent' && c.dataset.op!=='rent') show=false;
    if(curTab==='private' && !isPrivate) show=false;
    if(zone && c.dataset.loc!==zone) show=false;
    if(type && c.dataset.type!==type) show=false;
    c._visible = show;
  });
  updateCount();
  renderProps();
}

// El contador siempre refleja lo que hay en pantalla (antes decía "48" fijo)
function updateCount(){
  var el = document.getElementById('fCount');
  if(!el) return;
  var n = PROPS.filter(function(c){ return c._visible !== false; }).length;
  el.textContent = n + (n === 1 ? ' propiedad' : ' propiedades');
}

function clearFilters(){
  document.getElementById('fZone').value='';
  document.getElementById('fType').value='';
  applyFilters();
}

// Zonas a mostrar, en orden: primero las conocidas y después cualquier zona nueva
function zonesFor(cards, order){
  var seen = {};
  cards.forEach(function(c){ seen[c.dataset.loc] = true; });
  var list = order.filter(function(z){ return seen[z]; });
  Object.keys(seen).sort().forEach(function(z){ if(list.indexOf(z) === -1) list.push(z); });
  return list;
}

function renderZoneGroups(content, visible, order){
  zonesFor(visible, order).forEach(function(zone){
    var zCards = visible.filter(function(c){ return c.dataset.loc===zone; });
    var group = document.createElement('div');
    group.className='zone-group';
    group.innerHTML='<div class="zone-title"></div><div class="prop-grid"></div>';
    var title = group.querySelector('.zone-title');
    title.appendChild(document.createTextNode(zone));
    var badge = document.createElement('span');
    badge.className='zone-badge';
    badge.textContent = zCards.length+' propiedad'+(zCards.length>1?'es':'');
    title.appendChild(badge);
    var grid = group.querySelector('.prop-grid');
    zCards.forEach(function(c){ grid.appendChild(c.cloneNode(true)); });
    rebindCards(grid);
    content.appendChild(group);
  });
}

function renderProps(){
  var content = document.getElementById('propsContent');
  if(!content) return;
  content.innerHTML='';

  var visible = PROPS.filter(function(c){ return c._visible !== false; });
  if(visible.length===0){
    content.innerHTML='<div class="no-results">😕 No hay propiedades con esos filtros.<br><br><a href="https://wa.me/'+WA_NUMBER+'" target="_blank" rel="noopener noreferrer" style="color:var(--blue);font-weight:700;">Consultanos por WhatsApp →</a></div>';
    return;
  }

  if(curTab==='all'){
    renderZoneGroups(content, visible, ZONE_ORDER);
  } else if(curTab==='sale' || curTab==='rent'){
    var opLabel = curTab==='sale' ? 'Venta' : 'Alquiler';
    var header = document.createElement('div');
    header.className='section-header';
    header.innerHTML='<div class="section-tag">· '+opLabel.toUpperCase()+' ·</div><h2 class="section-title">'+(curTab==='sale'?'Propiedades en <span class="hl">venta</span>':'Propiedades en <span class="hl">alquiler</span>')+'</h2>';
    content.appendChild(header);
    // (las zonas de barrios privados también se listan si tienen propiedades en esa operación)
    renderZoneGroups(content, visible, ZONE_ORDER);
  } else if(curTab==='private'){
    var header3 = document.createElement('div');
    header3.className='section-header';
    header3.innerHTML='<div class="section-tag">· EXCLUSIVO ·</div><h2 class="section-title">Barrios <span class="hl">privados</span></h2>';
    content.appendChild(header3);
    var grid3 = document.createElement('div');
    grid3.className='prop-grid';
    visible.forEach(function(c){ grid3.appendChild(c.cloneNode(true)); });
    rebindCards(grid3);
    content.appendChild(grid3);
  }
}

// ── MODAL ──
function esc(t){ var d=document.createElement('div'); d.textContent=t==null?'':String(t); return d.innerHTML; }

// Precio para la ficha: "$ 450.000/mes", "USD 135.000" o "Consultar" (antes se anteponía un "$" a todo)
function priceHtml(price, suf){
  price = (price||'').trim();
  var main = /^\$/.test(price) ? '$&nbsp;'+esc(price.replace(/^\$\s*/,'')) : esc(price);
  return main + (suf ? '<span class="m-price-suf">'+esc(suf)+'</span>' : '');
}

function openModal(el){
  var d = el.querySelector('.md');
  if(!d) return;
  rememberFocus();
  var imgs = JSON.parse(d.dataset.imgs.replace(/&quot;/g,'"'));
  lbImgs = imgs;
  curLbIdx = 0;

  // Main image
  var mainImg = document.getElementById('mMainImg');
  mainImg.src = imgs[0] || '';
  mainImg.alt = d.dataset.title || '';
  document.getElementById('mGalCount').textContent = '📷 ' + imgs.length;
  var multi = imgs.length > 1;
  document.querySelector('.m-gal-prev').style.display = multi ? '' : 'none';
  document.querySelector('.m-gal-next').style.display = multi ? '' : 'none';

  // Thumbnails
  var thumbs = document.getElementById('mThumbs');
  thumbs.innerHTML='';
  thumbs.style.display = multi ? '' : 'none';
  imgs.forEach(function(src,i){
    var img=document.createElement('img');
    img.src=src; img.loading='lazy'; img.decoding='async';
    img.alt='Foto '+(i+1)+' de '+imgs.length;
    if(i===0) img.classList.add('active');
    img.onclick=function(e){
      e.stopPropagation();
      curLbIdx=i;
      mainImg.src=src;
      thumbs.querySelectorAll('img').forEach(function(t){t.classList.remove('active');});
      img.classList.add('active');
    };
    thumbs.appendChild(img);
  });

  // Header
  var badge=document.getElementById('mBadge');
  badge.textContent=d.dataset.op;
  badge.style.background=d.dataset.bc;
  document.getElementById('mTitle').textContent=d.dataset.addr;
  document.getElementById('mSubtitle').textContent=d.dataset.type+' en '+d.dataset.op+', '+d.dataset.loc;
  document.getElementById('mPrice').innerHTML=priceHtml(d.dataset.price, d.dataset.suf);
  document.getElementById('mExp').textContent = d.dataset.exp;

  // Stats — las medidas vienen como pequeños bloques .ms dentro de data-specs
  var specs = d.dataset.specs.replace(/&quot;/g,'"');
  var statsEl = document.getElementById('mStats');
  var statItems = [];
  var doc = new DOMParser().parseFromString('<div>'+specs+'</div>','text/html');
  doc.querySelectorAll('.ms').forEach(function(ms){
    var val = ms.querySelector('.ms-v') ? ms.querySelector('.ms-v').textContent : '';
    var lbl = ms.querySelector('.ms-l') ? ms.querySelector('.ms-l').textContent : '';
    if(val) statItems.push({val:val,lbl:lbl});
  });
  var icons = {'Ambientes':'🏠','Dormitorios':'🛏','Baños':'🚿','Cocheras':'🚗','Años':'📅','m² cub.':'📐'};
  statsEl.innerHTML = statItems.map(function(s){
    return '<div class="m-stat"><div class="m-stat-icon">'+(icons[s.lbl]||'📌')+'</div><div><div class="m-stat-label">'+esc(s.lbl)+'</div><div class="m-stat-val">'+esc(s.val)+'</div></div></div>';
  }).join('');

  // Desc
  document.getElementById('mDesc').textContent = d.dataset.desc;

  // Tags
  var feats=JSON.parse(d.dataset.feats.replace(/&quot;/g,'"'));
  var tagsHtml=feats.map(function(f){return'<span class="ft">'+esc(f)+'</span>';}).join('');
  if(d.dataset.apto==='true') tagsHtml+='<span class="ft ft-g">✓ Apto crédito</span>';
  document.getElementById('mTags').innerHTML=tagsHtml;

  // Map — ver mapQuery() más abajo
  var q = mapQuery(d);
  document.getElementById('mMap').src='https://www.google.com/maps?q='+encodeURIComponent(q)+'&z=17&hl=es&output=embed';
  document.getElementById('mMapLink').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);

  // WA button
  document.getElementById('mWaBtn').href = d.dataset.wa;

  var modal = document.getElementById('modal');
  modal.classList.add('open');
  modal.scrollTop = 0;
  lockScroll();
  document.getElementById('mClose').focus({preventScroll:true});
}


// ── MAPA ──
// Google sólo entiende localidades reales. Las "zonas" de la web (Merlo Centro, Merlo Sur, Barrio cerrado…)
// son internas, y si se las manda en la búsqueda el pin no aparece. Por eso acá se traduce cada zona a la
// localidad real y se usa sólo "Calle Altura" de la dirección.
var ZONE_TO_LOCALITY = {
  'Merlo Centro':'Merlo','Merlo Sur':'Merlo','Merlo Norte':'Merlo','Merlo':'Merlo',
  'San Antonio de Padua':'San Antonio de Padua',
  'Parque San Martín':'Parque San Martín, Merlo',
  'Libertad':'Libertad, Merlo',
  'Ituzaingó Norte':'Ituzaingó',
  'Moreno':'Moreno',
  'Barrio cerrado':'Francisco Álvarez, Moreno',
  'Solar de Álvarez':'Francisco Álvarez, Moreno'
};
// Si una propiedad no aparece bien en el mapa, se puede forzar con un atributo en el <div class="md">:
//   data-map="Calle 123, Localidad"   (texto de búsqueda)   o   data-map="-34.6650,-58.7280"   (coordenadas)
function mapQuery(d){
  if(d.dataset.map) return d.dataset.map;
  var street = (d.dataset.addr || '').split(/[,—–|]/)[0].trim();     // "Libertad 815, esquina Rosas — Piso 1" → "Libertad 815"
  var loc = ZONE_TO_LOCALITY[d.dataset.loc] || 'Merlo';
  return street + ', ' + loc + ', Provincia de Buenos Aires, Argentina';
}

function modalNav(dir){
  curLbIdx = (curLbIdx+dir+lbImgs.length)%lbImgs.length;
  var mainImg = document.getElementById('mMainImg');
  mainImg.src = lbImgs[curLbIdx];
  var thumbs = document.getElementById('mThumbs').querySelectorAll('img');
  thumbs.forEach(function(t,i){t.classList.toggle('active',i===curLbIdx);});
  var active = thumbs[curLbIdx];
  if(active && active.scrollIntoView) active.scrollIntoView({block:'nearest',inline:'center'});
  document.getElementById('mGalCount').textContent = '📷 '+(curLbIdx+1)+' / '+lbImgs.length;
}

function closeModal(){
  document.getElementById('modal').classList.remove('open');
  document.getElementById('lb').classList.remove('open');
  document.getElementById('mMap').src = 'about:blank';   // corta la carga del mapa mientras la ficha está cerrada
  if(!document.getElementById('tas-overlay').classList.contains('open')) unlockScroll();
  restoreFocus();
}
function closeModalOut(e){ if(e.target===document.getElementById('modal')) closeModal(); }

// ── LIGHTBOX ──
function openLb(idx){
  curLbIdx=idx;
  document.getElementById('lbImg').src=lbImgs[idx];
  document.getElementById('lbCtr').textContent=(idx+1)+' / '+lbImgs.length;
  document.getElementById('lb').classList.add('open');
  document.querySelector('#lb .lb-close').focus({preventScroll:true});
}
function closeLb(){
  document.getElementById('lb').classList.remove('open');
  var c = document.getElementById('mClose');
  if(c && document.getElementById('modal').classList.contains('open')) c.focus({preventScroll:true});
}
function lbNav(dir){
  curLbIdx=(curLbIdx+dir+lbImgs.length)%lbImgs.length;
  document.getElementById('lbImg').src=lbImgs[curLbIdx];
  document.getElementById('lbCtr').textContent=(curLbIdx+1)+' / '+lbImgs.length;
  var thumbs=document.getElementById('mThumbs').querySelectorAll('img');
  thumbs.forEach(function(t,i){ t.classList.toggle('active',i===curLbIdx); });
  document.getElementById('mMainImg').src=lbImgs[curLbIdx];
  document.getElementById('mGalCount').textContent = '📷 '+(curLbIdx+1)+' / '+lbImgs.length;
}

// ── SWIPE / ARRASTRE EN GALERÍAS (táctil + mouse) ──
// Un solo listener por imagen, colocado una vez al cargar la página (no se duplica
// al abrir/cerrar el modal o el lightbox, porque #mMainImg y #lbImg son elementos
// fijos del DOM: sólo cambia su atributo src).
// - touchstart/touchend van 'passive' (no interfieren con el scroll de la página).
// - touchmove va 'passive:false' PERO sólo llama preventDefault() cuando el gesto
//   ya se determinó horizontal (axis==='x'); si es vertical, se libera el control
//   para que el navegador haga scroll normal de la página.
function initSwipeNav(img, navFn){
  if(!img) return;
  var startX=0, startY=0, curX=0, dragging=false, axis=null, W=1, justDragged=false;

  function begin(x,y){
    startX=x; startY=y; curX=x; dragging=true; axis=null;
    W = img.clientWidth || img.offsetWidth || 300;
    img.style.transition='none';
  }
  function move(x,y,evt){
    if(!dragging) return;
    var dx=x-startX, dy=y-startY;
    if(axis===null){
      if(Math.abs(dx)<8 && Math.abs(dy)<8) return;
      axis = Math.abs(dx)>Math.abs(dy) ? 'x' : 'y';
      if(axis==='y'){ dragging=false; return; } // gesto vertical: se lo dejamos al scroll nativo de la página
    }
    if(axis==='x'){
      if(evt && evt.cancelable) evt.preventDefault();
      curX=x;
      img.style.transform='translateX('+dx+'px)';
    }
  }
  function end(){
    if(!dragging){ axis=null; return; }
    dragging=false;
    if(axis==='x'){
      justDragged=true;
      var dx=curX-startX;
      var threshold=Math.max(50, W*0.18);
      img.style.transition='transform .22s ease';
      if(dx<=-threshold){
        img.style.transform='translateX(-'+W+'px)';
        setTimeout(function(){ navFn(1); img.style.transition='none'; img.style.transform='translateX(0)'; },180);
      } else if(dx>=threshold){
        img.style.transform='translateX('+W+'px)';
        setTimeout(function(){ navFn(-1); img.style.transition='none'; img.style.transform='translateX(0)'; },180);
      } else {
        img.style.transform='translateX(0)';
        setTimeout(function(){ img.style.transition='none'; },220);
      }
    }
    axis=null;
  }

  // Táctil (celular / tablet)
  img.addEventListener('touchstart', function(e){
    var t=e.touches[0]; begin(t.clientX,t.clientY);
  }, {passive:true});
  img.addEventListener('touchmove', function(e){
    var t=e.touches[0]; move(t.clientX,t.clientY,e);
  }, {passive:false});
  img.addEventListener('touchend', function(){ end(); }, {passive:true});
  img.addEventListener('touchcancel', function(){
    dragging=false; axis=null; img.style.transition='transform .2s ease'; img.style.transform='translateX(0)';
  }, {passive:true});

  // Mouse (computadora) — arrastrar para cambiar de foto
  img.addEventListener('mousedown', function(e){
    e.preventDefault();
    img.style.cursor='grabbing';
    begin(e.clientX,e.clientY);
    function onMove(ev){ move(ev.clientX,ev.clientY,ev); }
    function onUp(){
      end();
      img.style.cursor='grab';
      document.removeEventListener('mousemove',onMove);
      document.removeEventListener('mouseup',onUp);
    }
    document.addEventListener('mousemove',onMove);
    document.addEventListener('mouseup',onUp);
  });

  // Evita que un arrastre (touch o mouse) dispare además el click nativo
  // (por ejemplo, abrir el lightbox sin querer justo después de deslizar).
  img.addEventListener('click', function(e){
    if(justDragged){ justDragged=false; e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
}


// ── MOBILE MENU ──
// toggleMenu() alterna; toggleMenu(false) fuerza cerrar (se usa al cambiar de sección)
function toggleMenu(force){
  var menu = document.getElementById('mobileMenu');
  var btn = document.getElementById('menuBtn');
  if(!menu) return;
  var open = typeof force === 'boolean' ? force : !menu.classList.contains('open');
  menu.classList.toggle('open', open);
  if(btn){
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  }
}

// ── CONTACT ──
function sendContact(){
  var name=document.getElementById('cName').value.trim();
  var msg=document.getElementById('cMsg').value.trim();
  var err=document.getElementById('cErr');
  if(!name||!msg){ err.style.display='block'; err.textContent='Por favor completá tu nombre y tu consulta antes de enviar.'; return; }
  err.style.display='none';
  var text='Hola, quiero hacer una consulta desde la web de Massuco Inmobiliaria.\nNombre: '+name+'\nConsulta: '+msg;
  window.open('https://wa.me/'+WA_NUMBER+'?text='+encodeURIComponent(text),'_blank','noopener');
}

// ── KEYBOARD ──
// Escape cierra sólo lo que está "arriba de todo": tasación → galería a pantalla completa → ficha → menú.
document.addEventListener('keydown',function(e){
  var tas = document.getElementById('tas-overlay');
  var lb = document.getElementById('lb');
  var modal = document.getElementById('modal');
  var tasOpen = tas.classList.contains('open');
  var lbOpen = lb.classList.contains('open');
  var modalOpen = modal.classList.contains('open');

  if(e.key==='Escape'){
    if(tasOpen) closeTasacion();
    else if(lbOpen) closeLb();
    else if(modalOpen) closeModal();
    else toggleMenu(false);
    return;
  }
  if(e.key==='Tab'){
    if(tasOpen) trapFocus(tas.querySelector('.tas-box'), e);
    else if(lbOpen) trapFocus(lb, e);
    else if(modalOpen) trapFocus(modal.querySelector('.modal-box'), e);
    return;
  }
  if(tasOpen) return;
  if(lbOpen){
    if(e.key==='ArrowLeft') lbNav(-1);
    if(e.key==='ArrowRight') lbNav(1);
  } else if(modalOpen){
    if(e.key==='ArrowLeft') modalNav(-1);
    if(e.key==='ArrowRight') modalNav(1);
  }
});

// ── APARICIÓN SUAVE AL SCROLLEAR ──
// Los elementos con clase "reveal" aparecen con un fundido corto cuando entran en pantalla.
// Sin IntersectionObserver (navegadores muy viejos) se muestran directamente.
var revealObserver = null;
function initReveal(root){
  var items = (root.querySelectorAll ? root.querySelectorAll('.reveal:not(.in)') : []);
  if(!items.length) return;
  if(!('IntersectionObserver' in window)){
    items.forEach(function(el){ el.classList.add('in'); });
    return;
  }
  if(!revealObserver){
    revealObserver = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(en.isIntersecting){ en.target.classList.add('in'); revealObserver.unobserve(en.target); }
      });
    },{rootMargin:'0px 0px -6% 0px',threshold:0.08});
  }
  items.forEach(function(el){ revealObserver.observe(el); });
}
