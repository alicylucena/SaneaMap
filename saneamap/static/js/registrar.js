/* Registrar problema — foto, local, categoria, consentimento e envio */
const $ = id => document.getElementById(id);
const CAT_KEYS = ['esgoto', 'descarte', 'coleta', 'bueiro'];
const t0 = Date.now();
const estado = { foto: null, fotoURL: null, lat: null, lng: null, endereco: '', bairro: '' };

/* ---------- categoria (dropdown do protótipo) ---------- */
function toggleCategoriaMenu() {
  const menu = $('categoria-menu'), trigger = $('categoria-trigger'), chevron = $('categoria-chevron');
  const isOpen = !menu.classList.contains('hidden');
  menu.classList.toggle('hidden');
  trigger.setAttribute('aria-expanded', String(!isOpen));
  chevron.textContent = isOpen ? 'expand_more' : 'expand_less';
}
function aplicarCategoria(label, iconName, btn) {
  $('categoria-selected-text').textContent = label;
  $('categoria-selected-icon').textContent = iconName;
  $('categoria-input').value = label;
  document.querySelectorAll('.categoria-option').forEach(opt => {
    opt.setAttribute('aria-selected', 'false');
    opt.classList.remove('bg-light-primary-container', 'text-light-on-primary-container');
    opt.classList.add('text-light-on-surface');
  });
  btn.setAttribute('aria-selected', 'true');
  btn.classList.remove('text-light-on-surface');
  btn.classList.add('bg-light-primary-container', 'text-light-on-primary-container');
}
function selectCategoria(label, iconName, btn) { aplicarCategoria(label, iconName, btn); toggleCategoriaMenu(); }
document.addEventListener('click', e => {
  const c = $('categoria-dropdown'), m = $('categoria-menu');
  if (c && m && !c.contains(e.target) && !m.classList.contains('hidden')) toggleCategoriaMenu();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('categoria-menu').classList.contains('hidden')) { toggleCategoriaMenu(); $('categoria-trigger').focus(); }
});
function updatePublishNotice() {
  $('publish-help-text').textContent = $('toggle-publicar').checked
    ? 'Marcado: você receberá um código (SANE-AAAA-NNN) para acompanhar o status e o ponto aparecerá anonimizado no mapa de calor.'
    : 'Desmarcado: nada fica salvo no sistema. Você só leva o texto pronto e o PDF da prova para protocolar no canal oficial.';
}
(function categoriaInicial() {
  const k = new URLSearchParams(location.search).get('categoria');
  const i = CAT_KEYS.indexOf(k);
  const opts = document.querySelectorAll('.categoria-option');
  if (i >= 0 && opts[i]) {
    const lab = opts[i].querySelector('span.font-label').textContent.trim();
    aplicarCategoria(lab, opts[i].querySelector('.material-symbols-outlined').textContent.trim(), opts[i]);
  } else if (opts[0]) {
    aplicarCategoria($('categoria-input').value, 'water_damage', opts[0]);
  }
})();

/* ---------- foto ---------- */
function abrirFoto(camera) {
  const i = $('foto-input');
  if (camera) i.setAttribute('capture', 'environment'); else i.removeAttribute('capture');
  i.value = ''; i.click();
}
function erroFoto(t) { const e = $('foto-erro'); e.textContent = t || ''; e.classList.toggle('hidden', !t); }
function removerFoto() {
  estado.foto = null; estado.fotoURL = null; erroFoto('');
  $('foto-preview').src = ''; $('foto-preview').classList.add('hidden');
  $('foto-vazia').classList.remove('hidden'); $('btn-remover-foto').classList.add('hidden');
}
function reduzir(file, max, qual) {
  return new Promise((ok, falha) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      let { width: w, height: h } = img; const r = Math.min(1, max / Math.max(w, h));
      w = Math.round(w * r); h = Math.round(h * r);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);   // redesenhar remove EXIF/GPS da foto
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? ok({ blob: b, dataURL: c.toDataURL('image/jpeg', qual) }) : falha(), 'image/jpeg', qual);
    };
    img.onerror = () => { URL.revokeObjectURL(url); falha(); };
    img.src = url;
  });
}
$('foto-input').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { erroFoto('Formato não permitido. Envie JPG, PNG ou WebP.'); return; }
  if (f.size > 15 * 1024 * 1024) { erroFoto('A foto é grande demais (máximo 15 MB).'); return; }
  try {
    const r = await reduzir(f, 1280, 0.82);
    estado.foto = r.blob; estado.fotoURL = r.dataURL; erroFoto('');
    $('foto-preview').src = r.dataURL; $('foto-preview').classList.remove('hidden');
    $('foto-vazia').classList.add('hidden'); $('btn-remover-foto').classList.remove('hidden');
  } catch (_) { erroFoto('Não foi possível ler esta imagem. Tente outra.'); }
});

/* ---------- localização ---------- */
const L_ = window.L;
const mapa = L_.map('mapa-local', { center: SM.CENTRO, zoom: 13, minZoom: 11,
  maxBounds: [[-7.95, -35.05], [-7.5, -34.7]], maxBoundsViscosity: 0.8 });
SM.camadaBase(mapa);
const pinIcon = L_.divIcon({ className: '', iconSize: [40, 40], iconAnchor: [20, 40],
  html: '<span class="w-10 h-10 rounded-full bg-vermelho-urgencia text-light-on-primary inline-flex items-center justify-center border-2 border-light-surface-container-lowest"><span class="material-symbols-outlined" aria-hidden="true">location_on</span></span>' });
let marcador = null, geoSeq = 0;
function dentro(lat, lng) { const l = SM.LIM; return lat >= l.latMin && lat <= l.latMax && lng >= l.lngMin && lng <= l.lngMax; }
function msgLocal(t) { $('local-endereco').textContent = t; }
async function definirLocal(lat, lng) {
  if (!dentro(lat, lng)) { msgLocal('Local fora da Ilha de Itamaracá (área piloto do SaneaMap). Escolha um ponto na ilha.'); return; }
  estado.lat = lat; estado.lng = lng; estado.endereco = ''; estado.bairro = '';
  if (!marcador) {
    marcador = L_.marker([lat, lng], { icon: pinIcon, draggable: true, keyboard: false }).addTo(mapa);
    marcador.on('dragend', () => { const p = marcador.getLatLng(); definirLocal(p.lat, p.lng); });
  } else marcador.setLatLng([lat, lng]);
  $('local-coords').textContent = lat.toFixed(4) + ', ' + lng.toFixed(4);
  msgLocal('Buscando endereço…');
  const seq = ++geoSeq;
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=pt-BR&lat=' + lat + '&lon=' + lng);
    const a = (await r.json()).address || {};
    if (seq !== geoSeq) return;
    estado.bairro = a.suburb || a.neighbourhood || a.quarter || a.village || a.hamlet || a.city_district || '';
    estado.endereco = [a.road, estado.bairro].filter(Boolean).join(', ');
  } catch (_) { if (seq !== geoSeq) return; }
  msgLocal((estado.endereco || 'Local marcado no mapa') + ' • Ilha de Itamaracá');
}
mapa.on('click', e => definirLocal(e.latlng.lat, e.latlng.lng));
function usarGPS() {
  if (!navigator.geolocation) { msgLocal('Seu navegador não oferece GPS. Toque no mapa para marcar o local.'); return; }
  msgLocal('Obtendo sua localização…');
  navigator.geolocation.getCurrentPosition(p => {
    mapa.setView([p.coords.latitude, p.coords.longitude], 17);
    definirLocal(p.coords.latitude, p.coords.longitude);
  }, err => {
    msgLocal(err.code === 1 ? 'Permissão de localização negada. Toque no mapa para marcar o local manualmente.'
                            : 'Não foi possível obter o GPS. Toque no mapa para marcar o local.');
  }, { enableHighAccuracy: true, timeout: 15000 });
}
setTimeout(() => mapa.invalidateSize(), 300);

/* ---------- descrição por áudio (Web Speech API) ---------- */
let rec = null;
function toggleAudio() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, msg = $('audio-msg'), b = $('btn-audio');
  const aviso = t => { msg.textContent = t; msg.classList.toggle('hidden', !t); };
  if (!SR) { aviso('Seu navegador não oferece ditado por voz. Digite a descrição.'); return; }
  if (rec) { rec.stop(); return; }
  rec = new SR(); rec.lang = 'pt-BR'; rec.interimResults = false;
  rec.onstart = () => { b.setAttribute('aria-pressed', 'true'); aviso('Ouvindo… fale a descrição.'); };
  rec.onresult = e => {
    const t = Array.from(e.results).map(r => r[0].transcript).join(' ').trim();
    const ta = $('desc-curta'); ta.value = (ta.value ? ta.value + ' ' : '') + t; ta.value = ta.value.slice(0, 280);
  };
  rec.onerror = ev => aviso(ev.error === 'not-allowed' ? 'Permissão do microfone negada. Digite a descrição.' : 'Não foi possível captar o áudio. Digite a descrição.');
  rec.onend = () => { rec = null; b.setAttribute('aria-pressed', 'false'); if (msg.textContent.startsWith('Ouvindo')) aviso(''); };
  rec.start();
}

/* ---------- envio ---------- */
function mostrarErro(t) { const e = $('form-erro'); e.textContent = t; e.classList.remove('hidden'); e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
$('form-registrar').addEventListener('submit', async ev => {
  ev.preventDefault();
  $('form-erro').classList.add('hidden');
  const desc = $('desc-curta').value.trim();
  if (!estado.foto) return mostrarErro('Passo 1: adicione uma foto do problema.');
  if (estado.lat === null) return mostrarErro('Passo 2: marque o local no mapa ou use o GPS.');
  if (desc.length < 10) return mostrarErro('Passo 3: descreva o problema com pelo menos 10 caracteres.');
  if (!$('aceite-lgpd').checked) return mostrarErro('Passo 4: aceite o Termo de Consentimento (LGPD) para continuar.');
  if (!$('antirobo').checked) return mostrarErro('Passo 4: confirme a verificação anti-robô.');
  if ($('website').value) return;
  const publicar = $('toggle-publicar').checked;
  const dados = {
    categoria: $('categoria-input').value, descricao: desc, referencia: $('referencia').value.trim(),
    lat: estado.lat, lng: estado.lng, endereco: estado.endereco, bairro: estado.bairro,
    dataISO: new Date().toISOString(), publicado: publicar, codigo: null, foto: estado.fotoURL,
  };
  const btn = $('btn-enviar'); btn.disabled = true; btn.classList.add('opacity-60');
  try {
    if (publicar) {                       // só envia ao servidor quando "Publicar no mapa" está marcado
      const fd = new FormData();
      fd.append('foto', estado.foto, 'foto.jpg');
      Object.entries({ categoria: dados.categoria, descricao: desc, referencia: dados.referencia, lat: dados.lat,
        lng: dados.lng, endereco: dados.endereco, bairro: dados.bairro, aceite_lgpd: '1',
        website: $('website').value, tempo_ms: Date.now() - t0 }).forEach(([k, v]) => fd.append(k, v));
      const r = await fetch('/api/ocorrencias', { method: 'POST', body: fd });
      const j = await r.json();
      if (!j.ok) throw new Error(j.erro || 'Falha ao enviar.');
      dados.codigo = j.codigo; dados.dataISO = j.criado_em;
    }
    try { sessionStorage.setItem('saneamap_resultado', JSON.stringify(dados)); }
    catch (_) { dados.foto = null; sessionStorage.setItem('saneamap_resultado', JSON.stringify(dados)); }
    location.href = '/resultado';
  } catch (e) {
    mostrarErro(e.message || 'Não foi possível enviar agora. Tente novamente.');
    btn.disabled = false; btn.classList.remove('opacity-60');
  }
});
