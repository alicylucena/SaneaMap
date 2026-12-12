/* Mapa de calor — somente dados publicados no banco */
const $ = id => document.getElementById(id);
const ACT = 'px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-sm';
const INA = 'px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-sm';
const ICONES = { 'Esgoto a céu aberto': 'water_damage', 'Descarte irregular': 'delete_sweep', 'Falta de coleta': 'local_shipping', 'Bueiro entupido': 'flood' };
const mapa = L.map('mapa-calor', { center: SM.CENTRO, zoom: 13, minZoom: 11, maxBounds: [[-7.95, -35.05], [-7.5, -34.7]], maxBoundsViscosity: 0.8 });
SM.camadaBase(mapa);
let camada = L.layerGroup().addTo(mapa), calor = null, marcadores = {}, filtroAtual = 'todos';
const codigoAlvo = (new URLSearchParams(location.search).get('codigo') || '').toUpperCase();

function cor(o) { return o.status === 'resolvido' ? 'bg-verde-mangue' : (o.dias > 30 ? 'bg-vermelho-urgencia' : 'bg-amarelo-sinalizacao'); }
function popup(o) {
  const d = document.createElement('div'); d.style.minWidth = '180px';
  const add = (t, b) => { const e = document.createElement(b ? 'strong' : 'div'); e.textContent = t; d.appendChild(e); return e; };
  add(o.categoria, true); add(o.endereco || o.bairro); add(o.descricao); add(o.status_texto + ' • ' + o.dias + (o.dias === 1 ? ' dia' : ' dias') + ' em aberto');
  const a = document.createElement('a'); a.href = '/acompanhar?codigo=' + encodeURIComponent(o.codigo); a.textContent = o.codigo; a.style.fontWeight = '600'; d.appendChild(a);
  return d;
}
function desenhar(lista) {
  camada.clearLayers(); marcadores = {};
  if (calor) { mapa.removeLayer(calor); calor = null; }
  lista.forEach(o => {
    const ic = L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 15],
      html: '<span class="w-[30px] h-[30px] rounded-full ' + cor(o) + ' text-light-on-primary inline-flex items-center justify-center border-2 border-white shadow"><span class="material-symbols-outlined text-label-lg" aria-hidden="true">' + (ICONES[o.categoria] || 'place') + '</span></span>' });
    const m = L.marker([o.lat, o.lng], { icon: ic, title: o.categoria + ' — ' + (o.endereco || o.bairro) }).bindPopup(popup(o));
    camada.addLayer(m); marcadores[o.codigo] = m;
  });
  mapa.invalidateSize();
  if (lista.length && L.heatLayer) {
    try {
      calor = L.heatLayer(lista.map(o => [o.lat, o.lng, o.status === 'resolvido' ? 0.2 : Math.min(1, 0.5 + o.dias / 120)]),
        { radius: 38, blur: 28, maxZoom: 16, gradient: { 0.3: '#2A9D8F', 0.6: '#E9C46A', 1: '#E76F51' } }).addTo(mapa);
    } catch (e) { calor = null; console.warn('Mapa de calor indisponível:', e); }   // os pontos continuam visíveis
  }
  $('mapa-vazio').classList.toggle('hidden', lista.length > 0);
  if (lista.length) mapa.fitBounds(L.latLngBounds(lista.map(o => [o.lat, o.lng])).pad(0.3), { maxZoom: 15 });
  else mapa.setView(SM.CENTRO, 13);
}
function recentes(lista) {
  const box = $('recentes'); box.replaceChildren();
  if (!lista.length) { const s = document.createElement('span'); s.className = 'font-body text-body-sm text-light-on-surface-variant'; s.textContent = 'Nenhum ponto publicado ainda.'; box.appendChild(s); return; }
  lista.slice(0, 5).forEach(o => {
    const a = document.createElement('a'); a.href = '/acompanhar?codigo=' + encodeURIComponent(o.codigo);
    a.className = 'p-gutter-sm rounded border border-light-outline-variant hover:border-light-primary flex flex-col gap-gutter-xs';
    const top = document.createElement('div'); top.className = 'flex items-center justify-between';
    const c = document.createElement('span'); c.className = 'font-mono text-mono-sm text-light-primary'; c.setAttribute('data-design-text-token', 'mono-sm'); c.textContent = o.codigo;
    const t = document.createElement('span'); t.className = 'font-label text-label-sm ' + (o.dias > 30 && o.status !== 'resolvido' ? 'text-light-error' : 'text-light-on-surface-variant'); t.setAttribute('data-design-text-token', 'label-sm');
    t.textContent = o.dias === 0 ? 'Hoje' : o.dias + (o.dias === 1 ? ' dia' : ' dias');
    top.append(c, t);
    const d = document.createElement('span'); d.className = 'font-body text-body-sm text-light-on-surface'; d.setAttribute('data-design-text-token', 'body-sm'); d.textContent = o.categoria + ' • ' + (o.endereco || o.bairro);
    a.append(top, d); box.appendChild(a);
  });
}
async function filtrar(k) {
  filtroAtual = k;
  document.querySelectorAll('[data-filtro]').forEach(b => { const on = b.dataset.filtro === k; b.setAttribute('aria-pressed', String(on)); b.className = on ? ACT : INA; });
  const lista = await (await fetch('/api/ocorrencias?categoria=' + k)).json();
  desenhar(lista); recentes(lista);
  return lista;
}
async function ranking() {
  const ul = $('ranking'); ul.replaceChildren();
  const r = await (await fetch('/api/ranking')).json();
  if (!r.length) { const li = document.createElement('li'); li.className = 'font-body text-body-sm text-light-on-surface-variant'; li.textContent = 'Sem dados suficientes para montar o ranking.'; ul.appendChild(li); return; }
  r.forEach((b, i) => {
    const li = document.createElement('li'); li.className = 'flex items-center justify-between p-gutter-sm rounded bg-light-surface-container-low';
    const n = document.createElement('span'); n.className = 'font-label text-label-md text-light-on-surface'; n.setAttribute('data-design-text-token', 'label-md'); n.textContent = (i + 1) + '. ' + b.bairro;
    const v = document.createElement('span'); v.className = 'font-mono text-mono-sm tabular-nums ' + (b.max_dias > 30 ? 'text-light-error' : b.max_dias > 14 ? 'text-light-tertiary' : 'text-light-secondary'); v.setAttribute('data-design-text-token', 'mono-sm');
    v.textContent = b.max_dias + ' dias máx. • ' + b.abertas + ' em aberto'; li.append(n, v); ul.appendChild(li);
  });
}
(async function () {
  try {
    const c = await (await fetch('/api/contagens')).json();
    document.querySelectorAll('[data-cont]').forEach(s => { s.textContent = c[s.dataset.cont] ?? 0; });
    $('mapa-sub').textContent = c.todos ? ('Visualize os ' + c.todos + (c.todos === 1 ? ' ponto publicado' : ' pontos publicados') + ' e as manchas de calor por concentração e tempo em aberto.') : 'Ainda não há pontos publicados. Registre o primeiro problema e marque “Publicar no mapa”.';
    await filtrar('todos'); await ranking();
    if (codigoAlvo && marcadores[codigoAlvo]) { mapa.setView(marcadores[codigoAlvo].getLatLng(), 16); marcadores[codigoAlvo].openPopup(); }
  } catch (_) { $('mapa-sub').textContent = 'Não foi possível carregar os dados agora.'; }
})();
setTimeout(() => mapa.invalidateSize(), 300);
