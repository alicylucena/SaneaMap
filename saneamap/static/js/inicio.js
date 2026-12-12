(async function () {
  const set = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };
  try {
    const r = await fetch('/api/indicadores'); const d = await r.json();
    if (d.cobertura && d.cobertura.valor) {
      set('ind-cobertura', d.cobertura.valor);
      set('ind-cobertura-txt', d.cobertura.descricao || ('Fonte: ' + d.cobertura.fonte));
    } else { set('ind-cobertura', '—'); set('ind-cobertura-txt', 'Dado não disponível.'); }
    set('ind-pontos', String(d.pontos));
    set('ind-pontos-txt', d.pontos ? ('Registros publicados em: ' + (d.bairros.join(', ') || 'bairros ainda não identificados') + '.')
                                   : 'Ainda não há registros publicados.');
    if (d.maior_tempo) {
      const m = d.maior_tempo;
      set('ind-tempo', m.dias + (m.dias === 1 ? ' dia' : ' dias'));
      set('ind-tempo-txt', m.categoria + ' em ' + (m.endereco || m.bairro) + ' em acompanhamento público.');
    } else { set('ind-tempo', '—'); set('ind-tempo-txt', 'Nenhum registro em aberto no momento.'); }
  } catch (e) {
    set('ind-pontos', '—'); set('ind-tempo', '—'); set('ind-cobertura', '—');
    ['ind-cobertura-txt', 'ind-pontos-txt', 'ind-tempo-txt'].forEach(i => set(i, 'Não foi possível carregar os dados agora.'));
  }
})();
