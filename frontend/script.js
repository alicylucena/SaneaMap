/* ==========================================================
   SaneaMap · Interatividade
   ========================================================== */
(() => {
  'use strict';

  // >>> Troque pelo número real do bot (formato internacional, só dígitos)
  const WHATSAPP_NUMBER = '5581900000000';
  const WHATSAPP_MSG = 'Olá! Quero registrar um problema de saneamento em Itamaracá.';

  const $  = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignora */ } }
  };

  /* ---------------- Modal reutilizável ---------------- */
  const modal = $('#modal');
  function openModal(title, html) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = html;
    modal.showModal();
  }
  $('#modalClose').addEventListener('click', () => modal.close());
  $('#modalOk').addEventListener('click', () => modal.close());
  modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });

  /* ---------------- Acessibilidade ---------------- */
  let scale = store.get('scale', 100);
  const fontLabel = $('#fontLabel');
  function applyScale() {
    document.documentElement.style.fontSize = scale + '%';
    fontLabel.textContent = scale + '%';
    store.set('scale', scale);
  }
  $('#fontDown').addEventListener('click', () => { scale = Math.max(80, scale - 10); applyScale(); });
  $('#fontUp').addEventListener('click',   () => { scale = Math.min(150, scale + 10); applyScale(); });
  applyScale();

  const contrastBtn = $('#contrastBtn');
  function applyContrast(on) {
    document.documentElement.classList.toggle('hc', on);
    contrastBtn.setAttribute('aria-pressed', on);
    store.set('hc', on);
  }
  contrastBtn.addEventListener('click', () => applyContrast(contrastBtn.getAttribute('aria-pressed') !== 'true'));
  applyContrast(store.get('hc', false));

  const voiceBtn = $('#voiceBtn');
  const synth = window.speechSynthesis;
  function stopVoice() {
    synth && synth.cancel();
    voiceBtn.setAttribute('aria-pressed', 'false');
    $('span', voiceBtn).textContent = 'Leitor de voz';
  }
  voiceBtn.addEventListener('click', () => {
    if (!synth) { openModal('Leitor de voz', '<p>Seu navegador não suporta leitura em voz alta.</p>'); return; }
    if (voiceBtn.getAttribute('aria-pressed') === 'true') { stopVoice(); return; }
    const selected = String(window.getSelection()).trim();
    const text = selected || $('#conteudo').innerText.replace(/\s+/g, ' ').slice(0, 4000);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR';
    u.onend = u.onerror = stopVoice;
    synth.cancel();
    synth.speak(u);
    voiceBtn.setAttribute('aria-pressed', 'true');
    $('span', voiceBtn).textContent = 'Parar leitura';
  });

  /* ---------------- Menu mobile + link ativo ---------------- */
  const nav = $('#mainNav');
  const menuToggle = $('#menuToggle');
  menuToggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', open);
  });
  $$('a', nav).forEach(a => a.addEventListener('click', () => {
    nav.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
  }));

  const navLinks = $$('a[href^="#"]', nav);
  const spy = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        navLinks.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + en.target.id));
      }
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  ['inicio', 'registrar', 'mapa', 'protocolos', 'solucoes', 'sobre'].forEach(id => { const el = document.getElementById(id); el && spy.observe(el); });

  $('#loginBtn').addEventListener('click', () =>
    openModal('Entrar', '<p>O login é opcional: você pode denunciar de forma 100% anônima, sem CPF e sem cadastro.</p><p>A área logada (para acompanhar seus protocolos em um só lugar) estará disponível em breve.</p>'));

  /* ---------------- WhatsApp ---------------- */
  $$('.js-whatsapp').forEach(a => {
    a.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MSG)}`;
    a.target = '_blank';
    a.rel = 'noopener';
  });

  /* ---------------- QR decorativo (7x7) ---------------- */
  const qrPattern = [
    '1101011',
    '1101011',
    '1100100',
    '0001010',
    '1101010',
    '1100001',
    '1100101'
  ];
  const qr = $('#qr');
  qrPattern.join('').split('').forEach(c => {
    const i = document.createElement('i');
    if (c === '1') i.className = 'on';
    qr.appendChild(i);
  });

  /* ---------------- Dados dos protocolos ---------------- */
  const STATUS = {
    aguardando:     'Aguardando encaminhamento',
    acompanhamento: 'Em acompanhamento',
    resolvido:      'Resolvido'
  };
  const ICON = { esgoto: 'waves', lixo: 'trash', bueiro: 'map', agua: 'drop' };
  const TYPE_TITLE = { esgoto: 'Esgoto a céu aberto', lixo: 'Acúmulo de lixo', agua: "Falta d'água", bueiro: 'Bueiro entupido' };

  const protocols = [
    { id: 'SANE-2026-138', type: 'esgoto', title: 'Esgoto na via pública', place: 'Pilar',       days: 18, affected: 34, status: 'aguardando',     mine: false },
    { id: 'SANE-2026-127', type: 'lixo',   title: 'Acúmulo de lixo',       place: 'Jaguaribe',   days: 26, affected: 21, status: 'acompanhamento', mine: false },
    { id: 'SANE-2026-112', type: 'bueiro', title: 'Bueiro obstruído',      place: 'Baixa Verde', days: 37, affected: 18, status: 'resolvido',      mine: false }
  ];
  let nextNumber = 139;
  let monthCount = 142;

  const ico = name => `<svg class="icon"><use href="#i-${name}"/></svg>`;

  function renderRadar() {
    const active = protocols.filter(p => p.status !== 'resolvido').slice(0, 2);
    $('#radarItems').innerHTML = active.map(p => `
      <article class="occ">
        <span class="occ-ico ${p.type}">${ico(ICON[p.type])}</span>
        <div>
          <small>${p.id}</small>
          <h4>${p.title}</h4>
          <p class="where">${ico('pin')} ${p.place} · há ${p.days} ${p.days === 1 ? 'dia' : 'dias'}</p>
        </div>
        <button class="affect-btn ${p.mine ? 'on' : ''}" data-id="${p.id}" aria-pressed="${p.mine}">
          ${ico('users')} Eu também sou afetado <b>+${p.affected}</b>
        </button>
      </article>`).join('');
  }

  function renderProtocols(filter = '') {
    const q = filter.trim().toLowerCase();
    const list = protocols.filter(p => !q || `${p.id} ${p.title} ${p.place} ${STATUS[p.status]}`.toLowerCase().includes(q));
    $('#protocolList').innerHTML = list.map(p => `
      <div class="p-row">
        <span class="occ-ico ${p.type}" style="width:56px;height:56px;border-radius:12px;display:grid;place-items:center">${ico(ICON[p.type])}</span>
        <div class="p-main">
          <small>${p.id}</small>
          <strong>${p.title}</strong>
          <span class="where">${ico('pin')}${p.place}</span>
        </div>
        <div class="p-metric"><small>Em aberto</small><strong>${p.days} ${p.days === 1 ? 'dia' : 'dias'}</strong></div>
        <div class="p-metric"><small>Afetados</small><strong>${ico('users')} ${p.affected}</strong></div>
        <span class="pill ${p.status}">${STATUS[p.status]}</span>
        <button class="round-btn" data-detail="${p.id}" aria-label="Ver detalhes de ${p.id}">${ico('chevron')}</button>
      </div>`).join('');
    $('#emptyMsg').hidden = list.length > 0;
  }

  function renderAll() { renderRadar(); renderProtocols($('#searchInput').value); }

  // "Eu também sou afetado"
  $('#radarItems').addEventListener('click', e => {
    const btn = e.target.closest('.affect-btn');
    if (!btn) return;
    const p = protocols.find(x => x.id === btn.dataset.id);
    p.mine = !p.mine;
    p.affected += p.mine ? 1 : -1;
    renderAll();
  });

  // Detalhes do protocolo
  $('#protocolList').addEventListener('click', e => {
    const btn = e.target.closest('[data-detail]');
    if (!btn) return;
    const p = protocols.find(x => x.id === btn.dataset.detail);
    openModal(p.id, `
      <p><strong>${p.title}</strong> · ${p.place}</p>
      <p>Status: <span class="pill ${p.status}">${STATUS[p.status]}</span></p>
      <p>Em aberto há <strong>${p.days} ${p.days === 1 ? 'dia' : 'dias'}</strong> · <strong>${p.affected}</strong> pessoas afetadas.</p>
      <p>Guarde este número para acompanhar a ocorrência a qualquer momento.</p>`);
  });

  $('#searchInput').addEventListener('input', e => renderProtocols(e.target.value));

  // Alternar praias no radar
  $('#beachToggle').addEventListener('change', e => {
    $$('.pin.beach').forEach(p => { p.hidden = !e.target.checked; });
  });

  /* ---------------- Formulário de denúncia ---------------- */
  let selectedType = 'esgoto';
  let photoName = null;
  let coords = null;

  $$('.type-opt').forEach(btn => btn.addEventListener('click', () => {
    selectedType = btn.dataset.type;
    $$('.type-opt').forEach(b => {
      const on = b === btn;
      b.classList.toggle('is-selected', on);
      b.setAttribute('aria-checked', on);
    });
  }));

  $('#photoInput').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      openModal('Arquivo muito grande', '<p>A foto deve ter no máximo 10 MB. Tente uma imagem menor.</p>');
      e.target.value = '';
      return;
    }
    photoName = file.name;
    $('#photoTitle').textContent = 'Foto adicionada';
    $('#photoSub').textContent = file.name;
    $('#photoBox').classList.add('done');
  });

  $('#geoBtn').addEventListener('click', () => {
    if (!navigator.geolocation) {
      openModal('Localização indisponível', '<p>Seu navegador não suporta geolocalização. Você pode enviar a localização pelo WhatsApp.</p>');
      return;
    }
    $('#geoSub').textContent = 'Buscando sinal de GPS...';
    navigator.geolocation.getCurrentPosition(
      pos => {
        coords = { lat: +pos.coords.latitude.toFixed(5), lng: +pos.coords.longitude.toFixed(5) };
        $('#geoTitle').textContent = 'Localização capturada';
        $('#geoSub').textContent = `${coords.lat}, ${coords.lng}`;
        $('#geoBtn').classList.add('done');
      },
      () => {
        $('#geoSub').textContent = 'GPS seguro e preciso';
        openModal('Não foi possível obter a localização', '<p>Verifique se você permitiu o acesso à localização no navegador e tente de novo.</p>');
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  });

  $('#reportForm').addEventListener('submit', e => {
    e.preventDefault();
    const id = `SANE-2026-${nextNumber++}`;
    protocols.unshift({
      id, type: selectedType, title: TYPE_TITLE[selectedType],
      place: coords ? 'Local enviado por GPS' : 'Local a confirmar',
      days: 0, affected: 1, status: 'aguardando', mine: true
    });
    monthCount++;
    $$('.js-month-count').forEach(el => { el.textContent = monthCount; });
    $('#activeCount').textContent = 28 + (nextNumber - 139);
    renderAll();

    openModal('Protocolo gerado!', `
      <p>Sua denúncia foi registrada de forma anônima:</p>
      <span class="proto">${id}</span>
      <p><strong>${TYPE_TITLE[selectedType]}</strong>${photoName ? ' · com foto' : ''}${coords ? ' · com localização' : ''}.</p>
      <p>Guarde este número e acompanhe o andamento na seção <a href="#protocolos" style="color:var(--teal);font-weight:700" onclick="document.getElementById('modal').close()">Protocolos</a>.</p>`);

    photoName = null; coords = null;
    $('#photoInput').value = '';
    $('#photoTitle').textContent = 'Adicionar foto';
    $('#photoSub').textContent = 'JPG ou PNG, até 10 MB';
    $('#photoBox').classList.remove('done');
    $('#geoTitle').textContent = 'Usar minha localização';
    $('#geoSub').textContent = 'GPS seguro e preciso';
    $('#geoBtn').classList.remove('done');
  });

  /* ---------------- Contadores animados ---------------- */
  function countUp(el) {
    const target = parseFloat(el.dataset.count);
    const dec = +(el.dataset.decimals || 0);
    const fmt = v => v.toFixed(dec).replace('.', ',');
    const start = performance.now(), dur = 1200;
    (function tick(now) {
      const t = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = fmt(target * eased);
      if (t < 1) requestAnimationFrame(tick); else el.textContent = fmt(target);
    })(start);
  }
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => { if (en.isIntersecting) { countUp(en.target); obs.unobserve(en.target); } });
    }, { threshold: .6 });
    $$('[data-count]').forEach(el => io.observe(el));
  }

  /* ---------------- "Saiba mais" e ajuda ---------------- */
  const INFO = {
    'Dossiês automáticos': 'Cada denúncia validada é reunida em um relatório por bairro, com fotos, localização, tempo em aberto e número de pessoas afetadas, pronto para ser enviado aos órgãos responsáveis.',
    'Rede de ecopontos': 'Pontos comunitários de descarte ajudam moradores e comerciantes a destinar corretamente resíduos que não devem ficar nas ruas.',
    'Fossas biodigestoras': 'Soluções descentralizadas que reduzem o despejo de esgoto enquanto a rede pública não alcança toda a ilha.',
    'Passaporte Turista Limpo': 'Ações positivas de visitantes viram pontos e benefícios com o comércio parceiro.',
    'Como funciona': 'Você registra o problema (site ou WhatsApp), recebe um protocolo anônimo, a ocorrência aparece no mapa e vira prova geolocalizada para cobrar solução.',
    'Privacidade e anonimato': 'Não pedimos CPF nem cadastro. Os dados enviados servem apenas para documentar o problema.',
    'Dados abertos': 'Os registros agregados por bairro serão publicados em formato aberto para jornalistas, pesquisadores e órgãos públicos.'
  };
  $$('[data-more]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const k = a.dataset.more;
    openModal(k, `<p>${INFO[k] || ''}</p>`);
  }));

  $('#helpBtn').addEventListener('click', () => openModal('Precisa de ajuda?', `
    <p><strong>1.</strong> Escolha o tipo de problema.</p>
    <p><strong>2.</strong> Adicione uma foto e sua localização.</p>
    <p><strong>3.</strong> Gere o protocolo anônimo e acompanhe o andamento.</p>
    <p>Prefere o WhatsApp? Use o botão verde da página.</p>`));

  /* ---------------- Início ---------------- */
  renderAll();
})();
