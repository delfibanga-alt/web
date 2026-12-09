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

var state = { tab:'all', loc:'all', type:'all', amb:'all', apto:false };
var curFichaId = null, curImgIdx = 0;
var stageItems = [], stageActive = 0;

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
document.addEventListener('DOMContentLoaded', function(){
  if(!window.MASSUCO_PROPERTIES || !window.MASSUCO_PROPERTIES.length){
    var warn = document.createElement('div');
    warn.style.cssText = 'background:#D90429;color:#fff;text-align:center;font-size:13px;font-weight:700;padding:10px 14px;';
    warn.textContent = '⚠️ No se pudo cargar properties.js — abrí este sitio desde su propia carpeta (nuevo-sitio), con properties.js al lado de index.html.';
    document.body.insertBefore(warn, document.body.firstChild);
  }
  safe(setupHeroStage, 'composición de portada');
  safe(setupZoneGrid, 'zonas');
  safe(setupFilterOptions, 'opciones de filtros');
  safe(renderAll, 'listado de propiedades');
  safe(setupServices, 'servicios');
  safe(setupReveal, 'animación al scrollear');
  safe(setupKeys, 'teclado');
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

// ── Scroll a sección, respetando el header fijo y prefers-reduced-motion ──
function goTo(id){
  var el = document.getElementById(id);
  if(!el) return;
  var header = document.querySelector('header');
  var headerH = header ? header.offsetHeight : 0;
  var y = el.getBoundingClientRect().top + window.pageYOffset - headerH - 14;
  window.scrollTo({top: Math.max(y,0), behavior: REDUCE_MOTION ? 'auto' : 'smooth'});
}
function toggleMenu(force){
  var m = document.getElementById('mobileMenu');
  var btn = document.getElementById('menuBtn');
  var open = (typeof force === 'boolean') ? force : !m.classList.contains('open');
  m.classList.toggle('open', open);
  btn.setAttribute('aria-expanded', open ? 'true' : 'false');
}
// Comprar / Alquilar desde el hero: fija la operación y va al catálogo.
function verCatalogo(opts){
  if(opts && opts.op){ state.tab = opts.op; }
  syncFilterUI();
  renderAll();
  goTo('propiedades');
}

// ════════════════════════════════════════════════════════════════════
//  1. INICIO — composición interactiva de fotos reales
//  Seleccionar una foto (clic, toque o Enter/Espacio con teclado)
//  actualiza la propiedad protagonista: zona, operación, precio y
//  enlace a su ficha. No abre la ficha directamente: eso lo hace el
//  enlace "Ver ficha →" que aparece en la leyenda, a propósito, para
//  que primero se pueda comparar mirando varias fotos.
// ════════════════════════════════════════════════════════════════════
function setupHeroStage(){
  var featured = PROPERTIES.filter(function(p){ return p.featured && isAvailable(p) && p.imgs && p.imgs.length; });
  if(featured.length < 6){
    featured = PROPERTIES.filter(function(p){ return isAvailable(p) && p.imgs && p.imgs.length; });
  }
  stageItems = featured.slice(0, 12);
  var track = document.getElementById('stageTrack');
  if(!track || !stageItems.length) return;
  track.innerHTML = stageItems.map(function(p, i){
    return '<div class="stage-tile'+(i===0?' active':'')+'" role="listitem" tabindex="0" data-i="'+i+'" '+
      'aria-label="Seleccionar '+p.title.replace(/"/g,'&quot;')+'" '+
      'onclick="selectStage('+i+')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();selectStage('+i+');}">'+
      '<img src="'+p.imgs[0]+'" alt="" loading="'+(i<3?'eager':'lazy')+'">'+
    '</div>';
  }).join('');
  updateStageCaption(0);

  if('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(en.isIntersecting && en.intersectionRatio > 0.65){
          selectStage(Number(en.target.dataset.i), true);
        }
      });
    }, {root: track, threshold: [0.65]});
    track.querySelectorAll('.stage-tile').forEach(function(t){ io.observe(t); });
  }
}
function selectStage(i, fromScroll){
  var p = stageItems[i];
  if(!p) return;
  stageActive = i;
  document.querySelectorAll('#stageTrack .stage-tile').forEach(function(t, idx){
    t.classList.toggle('active', idx===i);
  });
  updateStageCaption(i);
  if(!fromScroll){
    var tile = document.querySelector('#stageTrack .stage-tile[data-i="'+i+'"]');
    if(tile) tile.scrollIntoView({behavior: REDUCE_MOTION?'auto':'smooth', inline:'center', block:'nearest'});
  }
}
function updateStageCaption(i){
  var p = stageItems[i];
  if(!p) return;
  var cap = document.getElementById('stageCaption');
  if(!cap) return;
  var opColor = p.op==='rent' ? 'var(--red)' : 'var(--blue)';
  cap.innerHTML =
    '<div class="sc-main">'+
      '<div class="sc-loc">📍 '+p.loc+' <span class="sc-op" style="background:'+opColor+';">'+(p.op==='rent'?'Alquiler':'Venta')+'</span></div>'+
      '<div class="sc-title">'+p.title+'</div>'+
      '<div class="sc-price">'+priceLine(p)+'</div>'+
    '</div>'+
    '<a href="#" class="sc-link" onclick="openFicha(\''+p.id+'\');return false;">Ver ficha →</a>';
}

// ════════════════════════════════════════════════════════════════════
//  2. PROPIEDADES — zona esquemática + tabs + filtros + catálogo
// ════════════════════════════════════════════════════════════════════
function setupZoneGrid(){
  var counts = {};
  PROPERTIES.forEach(function(p){ if(p.loc && !isPrivate(p)) counts[p.loc] = (counts[p.loc]||0) + 1; });
  var zones = Object.keys(counts).sort(byOrder(ZONE_ORDER));
  var total = zones.reduce(function(s,z){return s+counts[z];}, 0);
  var el = document.getElementById('zoneGrid');
  var html = '<button class="zone-blk active" data-loc="all" onclick="setZone(\'all\')" role="listitem">Todas las zonas <span class="zn">'+total+'</span></button>';
  zones.forEach(function(z){
    html += '<button class="zone-blk" data-loc="'+z+'" onclick="setZone(\''+z.replace(/'/g,"\\'")+'\')" role="listitem">'+z+' <span class="zn">'+counts[z]+'</span></button>';
  });
  el.innerHTML = html;
}
function setZone(loc){
  state.loc = loc;
  if(loc !== 'all' && state.tab === 'private') state.tab = 'all';
  syncFilterUI();
  renderAll();
}
function setTab(tab){
  state.tab = tab;
  if(tab === 'private') state.loc = 'all';
  syncFilterUI();
  renderAll();
}
function setupFilterOptions(){
  var types = Array.from(new Set(PROPERTIES.map(function(p){return p.type;}).filter(Boolean))).sort(byOrder(TYPE_ORDER));
  fillSelect(document.getElementById('f-type'), types);
  var ambs = Array.from(new Set(PROPERTIES.map(function(p){return p.ambientes;}).filter(function(v){return v;}))).sort(function(a,b){return a-b;});
  var sel = document.getElementById('f-amb');
  ambs.forEach(function(a){
    var o = document.createElement('option'); o.value = a; o.textContent = a + (a===1?' ambiente':' ambientes'); sel.appendChild(o);
  });
  updateAptoVisibility();
}
// «Apto crédito» solo aplica a operaciones de venta; en Alquilar lo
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
function syncFilterUI(){
  document.querySelectorAll('.tab').forEach(function(b){ b.classList.toggle('active', b.dataset.tab === state.tab); });
  document.querySelectorAll('.zone-blk').forEach(function(b){ b.classList.toggle('active', b.dataset.loc === state.loc); });
  document.getElementById('f-type').value = state.type;
  document.getElementById('f-amb').value = state.amb;
  document.getElementById('f-apto').checked = state.apto;
  updateAptoVisibility();
}
function resetFilters(){
  state = { tab:'all', loc:'all', type:'all', amb:'all', apto:false };
  syncFilterUI();
  renderAll();
}
(function bindFilterEvents(){
  document.addEventListener('DOMContentLoaded', function(){
    document.getElementById('f-type').addEventListener('change', function(e){ state.type = e.target.value; renderAll(); });
    document.getElementById('f-amb').addEventListener('change', function(e){ state.amb = e.target.value; renderAll(); });
    document.getElementById('f-apto').addEventListener('change', function(e){ state.apto = e.target.checked; renderAll(); });
  });
})();

function matchesFilters(p){
  if(state.tab === 'private'){
    if(!isPrivate(p)) return false;
  } else {
    if(isPrivate(p)) return false;
    if(state.tab !== 'all' && p.op !== state.tab) return false;
    if(state.loc !== 'all' && p.loc !== state.loc) return false;
  }
  if(state.type !== 'all' && p.type !== state.type) return false;
  if(state.amb !== 'all' && String(p.ambientes) !== String(state.amb)) return false;
  if(state.apto && !p.aptoCredito) return false;
  return true;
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
function renderAll(){
  var filtered = PROPERTIES.filter(matchesFilters);
  filtered.sort(function(a,b){ return (isAvailable(a)===isAvailable(b)) ? 0 : (isAvailable(a) ? -1 : 1); });
  safe(function(){ renderPropGrid(filtered); }, 'grilla de propiedades');
  safe(function(){
    document.getElementById('f-count').textContent = filtered.length + ' de ' + PROPERTIES.length + ' propiedades';
  }, 'contador');
}
function renderPropGrid(filtered){
  var grid = document.getElementById('propGrid');
  if(!filtered.length){
    grid.innerHTML = '<div class="no-results">😕 No hay propiedades con esos filtros.<br><br>'+
      '<a href="https://wa.me/'+WA_NUMBER+'" target="_blank" rel="noopener noreferrer" style="color:var(--blue);font-weight:700;">Consultanos por WhatsApp →</a></div>';
    return;
  }
  grid.innerHTML = filtered.map(function(p){
    var avail = isAvailable(p);
    var obColor = p.op==='rent' ? 'var(--red)' : 'var(--blue)';
    var obText = p.status ? (p.status==='vendida'?'Vendido':'Alquilado') : (p.op==='rent'?'Alquiler':'Venta');
    var obBg = p.status ? 'var(--deep)' : obColor;
    return '<article class="prop-card'+(avail?'':' inactive')+'" tabindex="0" role="button" aria-label="Ver ficha de '+p.title.replace(/"/g,'&quot;')+'" '+
      'onclick="openFicha(\''+p.id+'\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();openFicha(\''+p.id+'\');}">'+
      '<div class="pc-ph"><span class="pc-ob" style="background:'+obBg+';">'+obText+'</span><img src="'+p.imgs[0]+'" alt="" loading="lazy"></div>'+
      '<div class="pc-body">'+
        '<div class="pc-loc">'+p.loc+' · '+p.type+'</div>'+
        '<div class="pc-title">'+p.title+'</div>'+
        '<div class="pc-specs">'+specsLine(p)+'</div>'+
        '<div class="pc-price"'+(p.status?' style="text-decoration:line-through;opacity:.6;"':'')+'>'+priceLine(p)+'</div>'+
        (p.aptoCredito ? '<div class="pc-apto">✓ Apta crédito</div>' : '')+
      '</div>'+
    '</article>';
  }).join('');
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
  if(s.action.tab){ state.tab = s.action.tab; state.loc='all'; syncFilterUI(); renderAll(); }
  goTo('propiedades');
}

// ════════════════════════════════════════════════════════════════════
//  FICHA (modal de detalle, con URL compartible ?prop=)
// ════════════════════════════════════════════════════════════════════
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
function priceRows(p){
  var tag = p.op==='rent' ? 'Alquiler' : 'Venta';
  var color = p.op==='rent' ? 'var(--red)' : 'var(--blue)';
  return '<div class="ficha-price-line"><span class="ficha-price-tag" style="background:'+color+';">'+tag+'</span><span class="ficha-price">'+priceLine(p)+'</span></div>';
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
  box.innerHTML =
    '<div class="ficha-gal">'+
      '<button class="ficha-close" onclick="closeFicha()" aria-label="Cerrar ficha">✕</button>'+
      '<button class="ficha-share" onclick="shareFicha(\''+p.id+'\')" title="Compartir" aria-label="Compartir ficha">🔗</button>'+
      (p.imgs.length>1 ? '<button class="ficha-gal-nav ficha-gal-prev" onclick="fichaNav(-1)" aria-label="Foto anterior">‹</button><button class="ficha-gal-nav ficha-gal-next" onclick="fichaNav(1)" aria-label="Foto siguiente">›</button>' : '')+
      '<img id="fichaImg" src="'+p.imgs[0]+'" alt="">'+
      (p.imgs.length>1 ? '<div class="ficha-gal-ctr" id="fichaCtr">1 / '+p.imgs.length+'</div>' : '')+
    '</div>'+
    '<div class="ficha-body">'+
      (p.status ? '<div class="status-banner">✓ '+(p.status==='vendida'?'VENDIDO':'ALQUILADO')+'</div>' : '')+
      '<div class="ficha-loc">📍 '+p.loc+' · '+p.type+'</div>'+
      '<h1 class="ficha-title">'+p.title+'</h1>'+
      '<div class="ficha-addr">'+(p.addr||'')+'</div>'+
      '<div class="ficha-price-row"'+(p.status?' style="text-decoration:line-through;opacity:.55;"':'')+'>'+priceRows(p)+(p.expensas?'<div class="ficha-exp">'+p.expensas+'</div>':'')+'</div>'+
      (specs.length ? '<div class="ficha-specs">'+specs.map(function(s){return '<div class="fs-item"><div class="fs-v">'+s[0]+'</div><div class="fs-l">'+s[1]+'</div></div>';}).join('')+'</div>' : '')+
      '<p class="ficha-desc">'+(p.desc||'')+'</p>'+
      (p.feats && p.feats.length ? '<div class="ficha-feats">'+p.feats.map(function(f){return '<span class="ff-chip">'+f+'</span>';}).join('')+'</div>' : '')+
      '<div class="ficha-ctas">'+
        '<a class="btn-wa" href="'+waLinkFor(p)+'" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" fill="white" width="16" height="16"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg> Consultar por WhatsApp</a>'+
        '<button class="fc-share" onclick="shareFicha(\''+p.id+'\')">🔗 Copiar link para compartir</button>'+
      '</div>'+
    '</div>';
}
function waLinkFor(p){ return p.wa || ('https://wa.me/'+WA_NUMBER); }
function fichaNav(dir){
  var p = PROPERTIES.find(function(x){return x.id===curFichaId;});
  if(!p) return;
  curImgIdx = (curImgIdx + dir + p.imgs.length) % p.imgs.length;
  document.getElementById('fichaImg').src = p.imgs[curImgIdx];
  var ctr = document.getElementById('fichaCtr');
  if(ctr) ctr.textContent = (curImgIdx+1) + ' / ' + p.imgs.length;
}
// Al cerrar la ficha no se pierde ni la posición de scroll ni los
// filtros: la ficha es un modal superpuesto, nunca una navegación, así
// que la página de atrás queda exactamente como estaba.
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

// ════════════════════════════════════════════════════════════════════
//  TASACIÓN (modal) — prepara el mensaje de WhatsApp para que la
//  persona lo revise y lo envíe ella misma (no se envía solo).
// ════════════════════════════════════════════════════════════════════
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
}

// ── TECLADO (Escape cierra modales, flechas navegan la galería de la ficha) ──
function setupKeys(){
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape'){
      if(document.getElementById('fichaOv').classList.contains('open')) closeFicha();
      else if(document.getElementById('tas-overlay').classList.contains('open')) closeTasacion();
      else if(document.getElementById('mobileMenu').classList.contains('open')) toggleMenu(false);
    }
    if(document.getElementById('fichaOv').classList.contains('open')){
      if(e.key === 'ArrowRight') fichaNav(1);
      if(e.key === 'ArrowLeft') fichaNav(-1);
    }
  });
  // Swipe táctil en la galería de la ficha (la de portada ya es scroll
  // nativo con scroll-snap, no necesita JS).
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

// ── REVEAL AL SCROLLEAR (hero/zona/línea roja/timeline se concentran
// el movimiento acá: el resto de la página es scroll nativo sin más) ──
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
