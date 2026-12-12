const $ = id => document.getElementById(id);
const BASE = 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ';
const BADGES = {
  aguardando: [BASE + 'bg-light-primary-container text-light-on-primary-container', 'hourglass_top'],
  acompanhamento: [BASE + 'bg-light-warning-container text-light-on-warning-container', 'pending_actions'],
  resolvido: [BASE + 'bg-light-secondary-container text-light-on-secondary-container', 'task_alt'],
};
function erro(t) { const e = $('res-erro'); e.textContent = t; e.classList.toggle('hidden', !t); if (t) $('res-section').classList.add('hidden'); }
async function buscar(codigo) {
  erro('');
  if (!codigo) { erro('Digite o código do protocolo (exemplo: SANE-2026-001).'); return; }
  let d;
  try { d = await (await fetch('/api/protocolo/' + encodeURIComponent(codigo))).json(); }
  catch (_) { erro('Não foi possível consultar agora. Tente novamente.'); return; }
  if (!d.ok) { erro(d.erro); return; }
  $('res-code').textContent = d.codigo;
  $('res-title').textContent = d.categoria + ' — ' + (d.endereco || d.bairro);
  $('res-sub').textContent = 'Registrado em ' + SM.fmtData(d.criado_em) + ' • Bairro: ' + d.bairro;
  const [cls, ico] = BADGES[d.status];
  $('res-badge').className = cls; $('res-icon').textContent = ico; $('res-status').textContent = d.status_texto;
  $('res-days').textContent = d.dias;
  const ol = $('res-timeline'); ol.replaceChildren();
  d.eventos.forEach(ev => {
    const li = document.createElement('li'); li.className = 'flex flex-col gap-gutter-xs';
    const s = document.createElement('span'); s.className = 'font-label text-label-sm text-light-primary'; s.setAttribute('data-design-text-token', 'label-sm');
    s.textContent = SM.fmtData(ev.data) + (SM.ehHoje(ev.data) ? ' • Hoje' : '');
    const p = document.createElement('p'); p.className = 'font-body text-body-md text-light-on-surface'; p.setAttribute('data-design-text-token', 'body-md');
    p.textContent = ev.descricao; li.append(s, p); ol.appendChild(li);
  });
  $('res-mapa').href = '/mapa?codigo=' + encodeURIComponent(d.codigo);
  $('res-privacidade').href = '/privacidade?codigo=' + encodeURIComponent(d.codigo);
  $('res-section').classList.remove('hidden');
}
function consultar(e) { e.preventDefault(); buscar($('protocol-input').value.trim().toUpperCase()); }
(function () { const c = new URLSearchParams(location.search).get('codigo'); if (c) { $('protocol-input').value = c.toUpperCase(); buscar(c.toUpperCase()); } })();
