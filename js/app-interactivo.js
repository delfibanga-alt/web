// ════════════════════════════════════════════════════════════════════
//  Massuco Inmobiliaria — Web interactiva (prototipo) — lógica
//  Mapa (Leaflet) + filtros sincronizados + carrusel + ficha compartible
// ════════════════════════════════════════════════════════════════════
var WA_NUMBER = '5491160931103';
var PROPERTIES = (window.MASSUCO_PROPERTIES || []).slice();
var REDUCE_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var ZONE_ORDER = ['Merlo Centro','Merlo Sur','Merlo Norte','San Antonio de Padua','Parque San Martín','Libertad','Ituzaingó Norte','Moreno','Barrio cerrado','Solar de Álvarez'];
var TYPE_ORDER = ['Casa','Departamento','PH','Dúplex','Galpón','Terreno','Local','Oficina'];

var state = { op:'all', loc:'all', type:'all', amb:'all', price:'all', apto:false, patio:false, mobileView:'list' };
var map, markersLayer, markerById = {};
var curFichaId = null, curImgIdx = 0;
var highlightedId = null;
var FAV_KEY = 'massuco_favoritos';
var FAV_MAX = 3;
var favorites = loadFavorites();

function loadFavorites(){
  try{
    var raw = localStorage.getItem(FAV_KEY);
    var arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  }catch(e){ return []; }
}
function saveFavorites(){
  try{ localStorage.setItem(FAV_KEY, JSON.stringify(favorites)); }catch(e){}
}
function isFavorite(id){ return favorites.indexOf(id) !== -1; }

function isAvailable(p){ return !p.status; }
function byOrder(order){
  return function(a,b){
    var ia = order.indexOf(a), ib = order.indexOf(b);
    if(ia===-1) ia = 999; if(ib===-1) ib = 999;
    return ia - ib || a.localeCompare(b);
  };
}

// ── INIT ──
document.addEventListener('DOMContentLoaded', function(){
  setupHero();
  setupZoneChips();
  setupFilterOptions();
  setupFilterEvents();
  initMap();
  renderAll();
  renderCarousel();
  renderCompareBar();
  setupReveal();
  setupHeroParallax();
  setupKeys();
  var params = new URLSearchParams(location.search);
  var p = params.get('prop');
  if(p && PROPERTIES.some(function(x){return x.id===p;})) openFicha(p, true);
});

// ── HERO ──
function setupHero(){
  var hero = PROPERTIES.find(function(p){ return p.id === 'victoriano-loza-1042'; })
          || PROPERTIES.find(function(p){ return p.op==='sale' && !p.status && p.imgs && p.imgs.length; })
          || PROPERTIES.find(function(p){ return p.imgs && p.imgs.length; });
  var img = document.getElementById('heroImg');
  if(hero && img){ img.src = hero.imgs[0]; img.alt = hero.title; }

  var locs = Array.from(new Set(PROPERTIES.map(function(p){return p.loc;}).filter(Boolean))).sort(byOrder(ZONE_ORDER));
  var types = Array.from(new Set(PROPERTIES.map(function(p){return p.type;}).filter(Boolean))).sort(byOrder(TYPE_ORDER));
  fillSelect(document.getElementById('hs-loc'), locs, 'Todas las zonas');
  fillSelect(document.getElementById('hs-type'), types, 'Todos los tipos');
}
function fillSelect(sel, items, allLabel){
  if(!sel) return;
  items.forEach(function(v){
    var o = document.createElement('option');
    o.value = v; o.textContent = v;
    sel.appendChild(o);
  });
}
function searchFromHero(){
  state.loc = document.getElementById('hs-loc').value || 'all';
  state.type = document.getElementById('hs-type').value || 'all';
  syncFilterUI();
  goExplorar({});
}
function goExplorar(opts){
  if(opts.op){ state.op = opts.op; }
  syncFilterUI();
  renderAll();
  document.getElementById('explorar').scrollIntoView({behavior: REDUCE_MOTION ? 'auto':'smooth'});
  if(opts.view==='map') setMobileView('map');
}
function goHome(){
  window.scrollTo({top:0, behavior: REDUCE_MOTION ? 'auto':'smooth'});
}
function setupHeroParallax(){
  if(REDUCE_MOTION) return;
  var img = document.getElementById('heroImg');
  var ticking = false;
  window.addEventListener('scroll', function(){
    if(ticking) return;
    ticking = true;
    requestAnimationFrame(function(){
      var y = window.scrollY || 0;
      if(y < window.innerHeight){
        img.style.transform = 'translateY(' + Math.min(y*0.18, 80) + 'px) scale(1.06)';
      }
      ticking = false;
    });
  }, {passive:true});
}

// ── EXPLORÁ POR ZONA (chips dinámicos) ──
function setupZoneChips(){
  var counts = {};
  PROPERTIES.forEach(function(p){ if(p.loc) counts[p.loc] = (counts[p.loc]||0) + 1; });
  var zones = Object.keys(counts).sort(byOrder(ZONE_ORDER));
  var el = document.getElementById('zoneChips');
  var html = '<button class="zc-btn active" data-loc="all" onclick="setZone(\'all\')">Ver todas <span class="zc-n">'+PROPERTIES.length+'</span></button>';
  zones.forEach(function(z){
    html += '<button class="zc-btn" data-loc="'+z+'" onclick="setZone(\''+z.replace(/'/g,"\\'")+'\')">'+z+' <span class="zc-n">'+counts[z]+'</span></button>';
  });
  el.innerHTML = html;
}
function setZone(loc){
  state.loc = loc;
  syncFilterUI();
  renderAll();
}

// ── FILTROS: opciones ──
function setupFilterOptions(){
  var types = Array.from(new Set(PROPERTIES.map(function(p){return p.type;}).filter(Boolean))).sort(byOrder(TYPE_ORDER));
  fillSelect(document.getElementById('f-type'), types, 'Tipo: todos');

  var ambs = Array.from(new Set(PROPERTIES.map(function(p){return p.ambientes;}).filter(function(v){return v;}))).sort(function(a,b){return a-b;});
  var sel = document.getElementById('f-amb');
  ambs.forEach(function(a){
    var o = document.createElement('option'); o.value = a; o.textContent = a + (a===1?' ambiente':' ambientes'); sel.appendChild(o);
  });
  updatePriceOptions();
}
function updatePriceOptions(){
  var sel = document.getElementById('f-price');
  sel.innerHTML = '';
  var def = document.createElement('option'); def.value='all';
  if(state.op === 'rent'){
    def.textContent = 'Precio: cualquiera ($/mes)';
    sel.appendChild(def);
    [['0-500000','Hasta $500.000'],['500000-800000','$500.000 – 800.000'],['800000-1200000','$800.000 – 1.200.000'],['1200000-999999999','Más de $1.200.000']]
      .forEach(function(r){ var o=document.createElement('option'); o.value=r[0]; o.textContent=r[1]; sel.appendChild(o); });
  } else if(state.op === 'sale'){
    def.textContent = 'Precio: cualquiera (USD)';
    sel.appendChild(def);
    [['0-60000','Hasta USD 60.000'],['60000-100000','USD 60.000 – 100.000'],['100000-150000','USD 100.000 – 150.000'],['150000-250000','USD 150.000 – 250.000'],['250000-999999999','Más de USD 250.000']]
      .forEach(function(r){ var o=document.createElement('option'); o.value=r[0]; o.textContent=r[1]; sel.appendChild(o); });
  } else {
    def.textContent = 'Precio (elegí Comprar o Alquilar)';
    sel.appendChild(def);
    sel.disabled = true;
    return;
  }
  sel.disabled = false;
}

// ── FILTROS: eventos ──
function setupFilterEvents(){
  document.querySelectorAll('#f-op .f-chip').forEach(function(btn){
    btn.addEventListener('click', function(){
      state.op = btn.dataset.op;
      state.price = 'all';
      document.querySelectorAll('#f-op .f-chip').forEach(function(b){b.classList.remove('active');});
      btn.classList.add('active');
      updatePriceOptions();
      renderAll();
    });
  });
  document.getElementById('f-type').addEventListener('change', function(e){ state.type = e.target.value; renderAll(); });
  document.getElementById('f-amb').addEventListener('change', function(e){ state.amb = e.target.value; renderAll(); });
  document.getElementById('f-price').addEventListener('change', function(e){ state.price = e.target.value; renderAll(); });
  document.getElementById('f-apto').addEventListener('change', function(e){ state.apto = e.target.checked; renderAll(); });
  document.getElementById('f-patio').addEventListener('change', function(e){ state.patio = e.target.checked; renderAll(); });
}
function syncFilterUI(){
  document.querySelectorAll('#f-op .f-chip').forEach(function(b){ b.classList.toggle('active', b.dataset.op === state.op); });
  document.querySelectorAll('.zc-btn').forEach(function(b){ b.classList.toggle('active', b.dataset.loc === state.loc); });
  document.getElementById('f-type').value = state.type;
  updatePriceOptions();
}
function resetFilters(){
  state = { op:'all', loc:'all', type:'all', amb:'all', price:'all', apto:false, patio:false, mobileView: state.mobileView };
  document.getElementById('f-amb').value = 'all';
  document.getElementById('f-apto').checked = false;
  document.getElementById('f-patio').checked = false;
  syncFilterUI();
  renderAll();
}
function setMobileView(v){
  state.mobileView = v;
  var grid = document.querySelector('.exp-grid');
  grid.classList.toggle('mv-list', v==='list');
  grid.classList.toggle('mv-map', v==='map');
  document.getElementById('vt-list').classList.toggle('active', v==='list');
  document.getElementById('vt-map').classList.toggle('active', v==='map');
  if(v==='map' && map){ setTimeout(function(){ map.invalidateSize(); }, 80); }
}

function matchesFilters(p){
  if(state.op !== 'all' && p.op !== state.op) return false;
  if(state.loc !== 'all' && p.loc !== state.loc) return false;
  if(state.type !== 'all' && p.type !== state.type) return false;
  if(state.amb !== 'all' && String(p.ambientes) !== String(state.amb)) return false;
  if(state.apto && !p.aptoCredito) return false;
  if(state.patio && !p.patio) return false;
  if(state.price !== 'all' && state.op !== 'all'){
    if(p.priceIsConsultar) return false; // precio a consultar: no entra en ningún rango numérico
    var parts = state.price.split('-');
    var lo = Number(parts[0]), hi = Number(parts[1]);
    if(p.priceNum == null || p.priceNum < lo || p.priceNum > hi) return false;
  }
  return true;
}

// ── RENDER LISTA + MAPA ──
function renderAll(){
  var filtered = PROPERTIES.filter(matchesFilters);
  filtered.sort(function(a,b){ return (isAvailable(a)===isAvailable(b)) ? 0 : (isAvailable(a) ? -1 : 1); });
  renderList(filtered);
  renderMapMarkers(filtered);
  document.getElementById('f-count').textContent = filtered.length + (filtered.length===1 ? ' propiedad encontrada' : ' propiedades encontradas');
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

function renderList(filtered){
  var col = document.getElementById('listCol');
  if(!filtered.length){
    col.innerHTML = '<div class="no-results">😕 No hay propiedades con esos filtros.<br><br>'+
      '<a href="https://wa.me/'+WA_NUMBER+'" target="_blank" rel="noopener noreferrer" style="color:var(--blue);font-weight:700;">Consultanos por WhatsApp →</a></div>';
    return;
  }
  col.innerHTML = filtered.map(function(p){
    var avail = isAvailable(p);
    var obColor = p.op==='rent' ? 'var(--red)' : 'var(--blue)';
    var statusTag = p.status ? '<span class="exp-ob" style="background:var(--deep);">'+(p.status==='vendida'?'Vendido':'Alquilado')+'</span>' : '<span class="exp-ob" style="background:'+obColor+';">'+(p.op==='rent'?'Alquiler':'Venta')+'</span>';
    return '<article class="exp-item'+(avail?'':' inactive')+'" id="item-'+p.id+'" tabindex="0" role="button" aria-label="Ver ficha de '+p.title.replace(/"/g,'&quot;')+'" onclick="openFicha(\''+p.id+'\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();openFicha(\''+p.id+'\');}" onmouseenter="hoverItem(\''+p.id+'\')" onmouseleave="unhoverItem()">'+
      '<div class="exp-ph">'+statusTag+'<button class="fav-btn'+(isFavorite(p.id)?' active':'')+'" aria-label="Guardar entre favoritos" onclick="event.stopPropagation();toggleFavorite(\''+p.id+'\')">'+(isFavorite(p.id)?'❤️':'🤍')+'</button><img src="'+p.imgs[0]+'" alt="" loading="lazy"></div>'+
      '<div class="exp-body">'+
        '<div class="exp-loc">📍 '+p.loc+' · '+p.type+'</div>'+
        '<div class="exp-title">'+p.title+'</div>'+
        '<div class="exp-specs">'+specsLine(p)+'</div>'+
        '<div class="exp-price"'+(p.status?' style="text-decoration:line-through;opacity:.6;"':'')+'>'+priceLine(p)+'</div>'+
        (p.aptoCredito ? '<div class="exp-apto">✓ Apta crédito</div>' : '')+
      '</div>'+
    '</article>';
  }).join('');
}

// ── MAPA (Leaflet) ──
function initMap(){
  map = L.map('leafletMap', {scrollWheelZoom:false}).setView([-34.672,-58.715], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
  markersLayer = L.layerGroup().addTo(map);
  map.on('click', function(){ hidePreview(); });
}
function pinIcon(p, hl){
  var cls = 'mi-pin op-'+p.op+(hl?' hl':'');
  var price = p.priceFmt ? p.priceFmt.replace('$ ','$').replace('USD ','U$S ') : '';
  return L.divIcon({
    className:'', html:'<div class="'+cls+'" id="pin-'+p.id+'"><div class="mi-pin-price">'+price+'</div></div>',
    iconSize:[30,38], iconAnchor:[15,34]
  });
}
function renderMapMarkers(filtered){
  markersLayer.clearLayers();
  markerById = {};
  var withLoc = filtered.filter(function(p){ return p.hasLocation && p.lat!=null && p.lng!=null; });
  withLoc.forEach(function(p){
    var m = L.marker([p.lat,p.lng], {icon:pinIcon(p,false)});
    m.on('click', function(){ highlightPin(p.id); showPreview(p); });
    m.addTo(markersLayer);
    markerById[p.id] = m;
  });
  if(withLoc.length){
    var bounds = L.latLngBounds(withLoc.map(function(p){return [p.lat,p.lng];}));
    map.fitBounds(bounds.pad(0.18), {animate: !REDUCE_MOTION});
  }
}
function hoverItem(id){
  if(!window.matchMedia('(hover:hover)').matches) return;
  highlightPin(id, true);
}
function unhoverItem(){
  if(!window.matchMedia('(hover:hover)').matches) return;
  clearHighlight();
}
function highlightPin(id, fromHover){
  clearHighlight();
  var p = PROPERTIES.find(function(x){return x.id===id;});
  var m = markerById[id];
  if(m && p){ m.setIcon(pinIcon(p, true)); highlightedId = id; }
  var item = document.getElementById('item-'+id);
  if(item) item.classList.add('hl');
}
function clearHighlight(){
  if(highlightedId){
    var p = PROPERTIES.find(function(x){return x.id===highlightedId;});
    var m = markerById[highlightedId];
    if(m && p) m.setIcon(pinIcon(p, false));
    var item = document.getElementById('item-'+highlightedId);
    if(item) item.classList.remove('hl');
  }
  highlightedId = null;
}
function showPreview(p){
  var card = document.getElementById('previewCard');
  card.innerHTML = '<button class="preview-close" onclick="hidePreview()">✕</button>'+
    '<div class="preview-ph"><img src="'+p.imgs[0]+'" alt=""></div>'+
    '<div class="preview-body">'+
      '<div class="preview-loc">'+p.loc+' · '+specsLine(p)+'</div>'+
      '<div class="preview-title">'+p.title+'</div>'+
      '<div class="preview-price">'+priceLine(p)+'</div>'+
      '<button class="preview-btn" onclick="openFicha(\''+p.id+'\')">Ver propiedad →</button>'+
    '</div>';
  card.classList.add('open');
}
function hidePreview(){ document.getElementById('previewCard').classList.remove('open'); }

// ── CARRUSEL DESTACADAS ──
function renderCarousel(){
  var featured = PROPERTIES.filter(function(p){ return p.featured && isAvailable(p); });
  if(!featured.length) featured = PROPERTIES.filter(isAvailable).slice(0,8);
  var el = document.getElementById('carousel');
  el.innerHTML = featured.map(function(p){
    var obColor = p.op==='rent' ? 'var(--red)' : 'var(--blue)';
    return '<div class="cc-card" tabindex="0" role="button" aria-label="Ver ficha de '+p.title.replace(/"/g,'&quot;')+'" onclick="openFicha(\''+p.id+'\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();openFicha(\''+p.id+'\');}">'+
      '<div class="cc-ph"><span class="cc-ob" style="background:'+obColor+';">'+(p.op==='rent'?'Alquiler':'Venta')+'</span>'+
      '<button class="fav-btn'+(isFavorite(p.id)?' active':'')+'" aria-label="Guardar entre favoritos" onclick="event.stopPropagation();toggleFavorite(\''+p.id+'\')">'+(isFavorite(p.id)?'❤️':'🤍')+'</button>'+
      '<img src="'+p.imgs[0]+'" alt="" loading="lazy"></div>'+
      '<div class="cc-body"><div class="cc-loc">'+p.loc+'</div><div class="cc-title">'+p.title+'</div><div class="cc-price">'+priceLine(p)+'</div></div>'+
    '</div>';
  }).join('');
}
function scrollCarousel(dir){
  document.getElementById('carousel').scrollBy({left: dir*300, behavior: REDUCE_MOTION ? 'auto':'smooth'});
}

// ── FICHA ──
function openFicha(id, fromLoad){
  var p = PROPERTIES.find(function(x){return x.id===id;});
  if(!p) return;
  curFichaId = id; curImgIdx = 0;
  renderFichaBody(p);
  document.getElementById('fichaOv').classList.add('open');
  lockScroll();
  if(!fromLoad){
    var url = location.pathname + '?prop=' + id;
    history.pushState({prop:id}, '', url);
  }
}
function renderFichaBody(p){
  var box = document.getElementById('fichaBox');
  var specs = [
    p.ambientes ? [p.ambientes,'Ambientes'] : null,
    p.dormitorios ? [p.dormitorios,'Dormitorios'] : null,
    p.banos ? [p.banos,'Baños'] : null,
    p.cocheras ? [p.cocheras,'Cocheras'] : null,
    [p.superficieCubiertaM2 ? (p.superficieCubiertaM2+' m²') : 'No especif.','Sup. cubierta'],
    p.antiguedad ? [p.antiguedad,'Años'] : null
  ].filter(Boolean);
  var shareUrl = location.origin + location.pathname + '?prop=' + p.id;
  box.innerHTML =
    '<div class="ficha-gal">'+
      '<button class="ficha-close" onclick="closeFicha()">✕</button>'+
      '<button class="ficha-share" onclick="shareFicha(\''+p.id+'\')" title="Compartir">🔗</button>'+
      (p.imgs.length>1 ? '<button class="ficha-gal-nav ficha-gal-prev" onclick="fichaNav(-1)">‹</button><button class="ficha-gal-nav ficha-gal-next" onclick="fichaNav(1)">›</button>' : '')+
      '<img id="fichaImg" src="'+p.imgs[0]+'" alt="">'+
      (p.imgs.length>1 ? '<div class="ficha-gal-ctr" id="fichaCtr">1 / '+p.imgs.length+'</div>' : '')+
    '</div>'+
    '<div class="ficha-body">'+
      (p.status ? '<div class="status-banner">✓ '+(p.status==='vendida'?'VENDIDO':'ALQUILADO')+'</div>' : '')+
      '<div class="ficha-loc">📍 '+p.loc+' · '+p.type+'</div>'+
      '<h1 class="ficha-title">'+p.title+'</h1>'+
      '<div class="ficha-addr">'+(p.addr||'')+'</div>'+
      '<div class="ficha-price-row"><div class="ficha-price"'+(p.status?' style="text-decoration:line-through;opacity:.55;"':'')+'>'+priceLine(p)+'</div>'+(p.expensas?'<div class="ficha-exp">'+p.expensas+'</div>':'')+'</div>'+
      (specs.length ? '<div class="ficha-specs">'+specs.map(function(s){return '<div class="fs-item"><div class="fs-v">'+s[0]+'</div><div class="fs-l">'+s[1]+'</div></div>';}).join('')+'</div>' : '')+
      '<p class="ficha-desc">'+(p.desc||'')+'</p>'+
      (p.feats && p.feats.length ? '<div class="ficha-feats">'+p.feats.map(function(f){return '<span class="ff-chip">'+f+'</span>';}).join('')+'</div>' : '')+
      '<div class="ficha-ctas">'+
        '<a class="fc-wa" href="'+p.wa+'" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" fill="white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg> Consultar por WhatsApp</a>'+
        '<button class="fc-share" onclick="shareFicha(\''+p.id+'\')">🔗 Copiar link para compartir</button>'+
      '</div>'+
    '</div>';
}
function fichaNav(dir){
  var p = PROPERTIES.find(function(x){return x.id===curFichaId;});
  if(!p) return;
  curImgIdx = (curImgIdx + dir + p.imgs.length) % p.imgs.length;
  document.getElementById('fichaImg').src = p.imgs[curImgIdx];
  var ctr = document.getElementById('fichaCtr');
  if(ctr) ctr.textContent = (curImgIdx+1) + ' / ' + p.imgs.length;
}
function closeFicha(skipHistory){
  document.getElementById('fichaOv').classList.remove('open');
  unlockScroll();
  curFichaId = null;
  if(!skipHistory && location.search.indexOf('prop=') !== -1){
    history.pushState({}, '', location.pathname);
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

// ── TASACIÓN (igual al sitio actual) ──
function openTasacion(){
  document.getElementById('tas-overlay').classList.add('open');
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

// ── TECLADO ──
function setupKeys(){
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape'){
      if(document.getElementById('fichaOv').classList.contains('open')) closeFicha();
      else if(document.getElementById('tas-overlay').classList.contains('open')) closeTasacion();
      else if(document.getElementById('compareOv').classList.contains('open')) closeCompare();
      hidePreview();
    }
    if(document.getElementById('fichaOv').classList.contains('open')){
      if(e.key === 'ArrowRight') fichaNav(1);
      if(e.key === 'ArrowLeft') fichaNav(-1);
    }
  });
  // swipe táctil en la galería de la ficha
  var startX = null;
  document.addEventListener('touchstart', function(e){
    if(e.target.closest && e.target.closest('.ficha-gal')) startX = e.touches[0].clientX;
  }, {passive:true});
  document.addEventListener('touchend', function(e){
    if(startX==null) return;
    var dx = e.changedTouches[0].clientX - startX;
    if(Math.abs(dx) > 40) fichaNav(dx < 0 ? 1 : -1);
    startX = null;
  }, {passive:true});
}

// ── FAVORITOS Y COMPARADOR ──
function toggleFavorite(id){
  var idx = favorites.indexOf(id);
  if(idx !== -1){
    favorites.splice(idx,1);
  } else {
    if(favorites.length >= FAV_MAX){
      renderCompareBar(true);
      return;
    }
    favorites.push(id);
  }
  saveFavorites();
  renderList(PROPERTIES.filter(matchesFilters).sort(function(a,b){ return (isAvailable(a)===isAvailable(b)) ? 0 : (isAvailable(a) ? -1 : 1); }));
  renderCarousel();
  renderCompareBar();
}
function clearFavorites(){
  favorites = [];
  saveFavorites();
  renderList(PROPERTIES.filter(matchesFilters).sort(function(a,b){ return (isAvailable(a)===isAvailable(b)) ? 0 : (isAvailable(a) ? -1 : 1); }));
  renderCarousel();
  renderCompareBar();
  closeCompare();
}
function renderCompareBar(warn){
  var bar = document.getElementById('compareBar');
  var text = document.getElementById('compareBarText');
  if(favorites.length){
    bar.classList.add('show');
    text.textContent = favorites.length + (favorites.length===1 ? ' propiedad guardada' : ' propiedades guardadas') + (warn ? ' — podés comparar hasta 3 a la vez' : '');
  } else {
    bar.classList.remove('show');
  }
}
function openCompare(){
  var items = favorites.map(function(id){ return PROPERTIES.find(function(p){return p.id===id;}); }).filter(Boolean);
  var cols = items.map(function(p){
    var sup = p.superficieCubiertaM2 ? p.superficieCubiertaM2 + ' m²' : 'No especificado';
    var price = p.priceIsConsultar ? 'Consultar' : priceLine(p);
    return '<div class="cmp-col">'+
      '<button class="cmp-remove" onclick="toggleFavorite(\''+p.id+'\');openCompare();" aria-label="Quitar de la comparación">✕</button>'+
      '<div class="cmp-ph"><img src="'+p.imgs[0]+'" alt=""></div>'+
      '<div class="cmp-body">'+
        '<div class="cmp-title">'+p.title+'</div>'+
        '<div class="cmp-row"><span>Precio</span><b>'+price+'</b></div>'+
        '<div class="cmp-row"><span>Localidad</span><b>'+p.loc+'</b></div>'+
        '<div class="cmp-row"><span>Superficie cub.</span><b>'+sup+'</b></div>'+
        '<div class="cmp-row"><span>Ambientes</span><b>'+(p.ambientes||'—')+'</b></div>'+
        '<button class="preview-btn" style="margin-top:10px;" onclick="closeCompare();openFicha(\''+p.id+'\')">Ver ficha →</button>'+
      '</div>'+
    '</div>';
  });
  while(cols.length < 3){
    cols.push('<div class="cmp-empty">Guardá una propiedad con el corazón ❤️ para compararla acá</div>');
  }
  document.getElementById('compareGrid').innerHTML = cols.join('');
  document.getElementById('compareOv').classList.add('open');
  lockScroll();
}
function closeCompare(){
  document.getElementById('compareOv').classList.remove('open');
  if(!document.getElementById('fichaOv').classList.contains('open') && !document.getElementById('tas-overlay').classList.contains('open')) unlockScroll();
}

// ── REVEAL AL SCROLLEAR ──
function setupReveal(){
  var els = document.querySelectorAll('.reveal');
  if(!('IntersectionObserver' in window) || REDUCE_MOTION){
    els.forEach(function(el){ el.classList.add('in'); });
    return;
  }
  var obs = new IntersectionObserver(function(entries){
    entries.forEach(function(en){ if(en.isIntersecting){ en.target.classList.add('in'); obs.unobserve(en.target); } });
  }, {threshold:.15});
  els.forEach(function(el){ obs.observe(el); });
}
