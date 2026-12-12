const $ = id => document.getElementById(id);
(function () { const c = new URLSearchParams(location.search).get('codigo'); if (c) $('priv-codigo').value = c.toUpperCase(); })();
async function enviarSolicitacao(e) {
  e.preventDefault();
  const fb = $('privacy-feedback'), btn = e.target.querySelector('button[type="submit"]');
  const corpo = { tipo: $('priv-tipo').value, codigo: $('priv-codigo').value.trim(), descricao: $('priv-descricao').value.trim(),
    contato: $('priv-contato').value.trim(), website: $('priv-website').value };
  if (corpo.descricao.length < 10) { fb.textContent = 'Descreva a solicitação com pelo menos 10 caracteres.'; return; }
  btn.disabled = true; fb.textContent = 'Enviando…';
  try {
    const j = await (await fetch('/api/privacidade', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })).json();
    if (!j.ok) { fb.textContent = j.erro; }
    else { fb.textContent = 'Solicitação ' + j.protocolo + ' recebida. Ela será analisada pela equipe do SaneaMap; o envio não significa atendimento automático.'; e.target.reset(); }
  } catch (_) { fb.textContent = 'Não foi possível enviar agora. Tente novamente.'; }
  btn.disabled = false;
}
