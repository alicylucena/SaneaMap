/* Recursos de acessibilidade compartilhados por todas as páginas */
(function () {
  const FS_KEY = 'saneamap_fonte', HC_KEY = 'saneamap_contraste';
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  let fontScale = parseInt(store.get(FS_KEY) || '100', 10);
  if (isNaN(fontScale)) fontScale = 100;

  function applyFont() { document.documentElement.style.fontSize = fontScale + '%'; }
  window.adjustFont = function (dir) {
    fontScale = Math.min(130, Math.max(90, fontScale + dir * 10));
    store.set(FS_KEY, String(fontScale)); applyFont();
  };
  function applyContrast(on) { document.documentElement.classList.toggle('alto-contraste', on); }
  window.toggleContrast = function () {
    const on = !document.documentElement.classList.contains('alto-contraste');
    store.set(HC_KEY, on ? '1' : '0'); applyContrast(on);
  };
  applyFont(); applyContrast(store.get(HC_KEY) === '1');

  /* Leitura em voz (somente quando o usuário pedir) */
  const synth = window.speechSynthesis;
  let lendo = false;
  function setBtn(on) {
    const b = document.getElementById('btn-ouvir'); if (!b) return;
    b.setAttribute('aria-pressed', String(on));
    const spans = b.querySelectorAll('span');
    spans[0].textContent = on ? 'stop_circle' : 'volume_up';
    spans[spans.length - 1].textContent = on ? 'Parar leitura' : 'Ouvir página';
  }
  window.toggleSpeech = function () {
    if (!synth) { alert('Seu navegador não oferece leitura em voz.'); return; }
    if (lendo) { synth.cancel(); lendo = false; setBtn(false); return; }
    const main = document.querySelector('main'); if (!main) return;
    const partes = [];
    main.querySelectorAll('h1,h2,h3,p,li,label>span:first-child').forEach(el => {
      if (el.closest('.hidden') || el.closest('[aria-hidden="true"]')) return;
      const t = el.textContent.replace(/\s+/g, ' ').trim();
      if (t.length > 1) partes.push(t);
    });
    if (!partes.length) return;
    lendo = true; setBtn(true);
    partes.forEach((t, i) => {
      const u = new SpeechSynthesisUtterance(t); u.lang = 'pt-BR'; u.rate = 1;
      if (i === partes.length - 1) u.onend = () => { lendo = false; setBtn(false); };
      u.onerror = () => { lendo = false; setBtn(false); };
      synth.speak(u);
    });
  };
  window.addEventListener('beforeunload', () => synth && synth.cancel());

  /* utilitários comuns */
  window.SM = {
    fmtData(iso) {
      const d = new Date(iso); const p = n => String(n).padStart(2, '0');
      return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear();
    },
    fmtDataHora(iso) {
      const d = new Date(iso); const p = n => String(n).padStart(2, '0');
      return SM.fmtData(iso) + ' às ' + p(d.getHours()) + ':' + p(d.getMinutes());
    },
    ehHoje(iso) { return new Date(iso).toDateString() === new Date().toDateString(); },
    /* Camada base do mapa: OpenStreetMap, com troca automática se os blocos não carregarem */
    camadaBase(mapa) {
      const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa);
      let ok = 0, falhas = 0, trocou = false;
      osm.on('tileload', () => { ok++; });
      osm.on('tileerror', () => {
        falhas++;
        if (!trocou && ok === 0 && falhas >= 3) {
          trocou = true; mapa.removeLayer(osm);
          L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
            { maxZoom: 19, subdomains: 'abcd', attribution: '© OpenStreetMap, © CARTO' }).addTo(mapa);
        }
      });
      return osm;
    },
    CENTRO: [-7.7478, -34.8256],
    LIM: { latMin: -7.82, latMax: -7.62, lngMin: -34.95, lngMax: -34.78 },
  };
})();
