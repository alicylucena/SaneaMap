/* Resultado e Prova — texto para cópia, PDF do dossiê e próximos passos */
const $ = id => document.getElementById(id);
let dados = null;
try { dados = JSON.parse(sessionStorage.getItem('saneamap_resultado') || 'null'); } catch (_) {}

function linhasTexto(d) {
  const local = d.endereco ? d.endereco + ', Ilha de Itamaracá/PE' : 'Ilha de Itamaracá/PE';
  const ref = d.referencia ? ' (' + d.referencia + ')' : '';
  const dh = SM.fmtDataHora(d.dataISO);
  return [
    ['Assunto', d.categoria + ' — ' + local],
    ['Localização GPS', Number(d.lat).toFixed(4) + ', ' + Number(d.lng).toFixed(4) + ref],
    ['Data/Hora do registro', dh + (d.codigo ? '  •  Referência SaneaMap: ' + d.codigo : '')],
    ['Relato', d.descricao + ' Segue em anexo o PDF da prova com fotografia e coordenadas georreferenciadas.'],
    ['Origem', 'Documento organizado pelo SaneaMap, plataforma cidadã independente. Não é protocolo oficial.'],
  ];
}

if (!dados) {
  document.querySelector('main').innerHTML =
    '<section class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md items-start">' +
    '<h1 class="font-headline text-headline-md text-light-on-surface">Nenhum registro em andamento</h1>' +
    '<p class="font-body text-body-md text-light-on-surface-variant">O texto e o PDF da prova ficam disponíveis logo após o preenchimento do formulário. Se você escolheu não publicar, nada fica salvo no sistema e é preciso refazer o registro.</p>' +
    '<a href="/registrar" class="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-light-primary text-light-on-primary font-label text-label-lg">Registrar problema</a></section>';
} else {
  const pub = !!dados.codigo;
  if (pub) {
    $('res-codigo').textContent = dados.codigo;
    $('res-sub').textContent = 'Guarde o código abaixo para acompanhar os dias em aberto. Se preferir não publicar em um próximo registro, nada fica salvo no sistema.';
    $('caminho2-texto').textContent = 'Digite o código ' + dados.codigo + ' para ver o status e há quantos dias o problema está em aberto.';
  } else {
    $('res-titulo').textContent = 'Prova pronta — nada foi salvo no sistema';
    $('res-sub').textContent = 'Você escolheu não publicar: não há código de registro nem ponto no mapa. Copie o texto e baixe o PDF agora; eles não ficam guardados depois que você sair desta página.';
    $('res-codigo-box').classList.add('hidden');
    $('caminho2-texto').textContent = 'Este registro não foi publicado, então não há protocolo do SaneaMap para acompanhar.';
  }
  const box = $('texto-pronto');
  linhasTexto(dados).forEach(([k, v]) => {
    const p = document.createElement('p'); p.setAttribute('data-design-text-token', 'body-sm');
    const s = document.createElement('strong'); s.textContent = k + ': ';
    p.append(s, document.createTextNode(v)); box.appendChild(p);
  });
  const nome = 'Prova_' + (dados.codigo || ('SaneaMap-' + dados.dataISO.slice(0, 10))) + '.pdf';
  $('pdf-nome').textContent = nome;
  $('pdf-desc').textContent = 'Inclui foto, coordenadas GPS e carimbo de data/hora. Não é protocolo oficial: leve-o ao canal responsável.';
  if (dados.foto) { $('pdf-thumb').src = dados.foto; $('pdf-thumb').classList.remove('hidden'); }
}

function copyText() {
  if (!dados) return;
  const txt = linhasTexto(dados).map(([k, v]) => k + ': ' + v).join('\n');
  const label = $('copy-label');
  const ok = () => { label.textContent = 'Texto copiado!'; setTimeout(() => { label.textContent = 'Copiar texto pronto'; }, 2000); };
  const fallback = () => {
    const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); ok(); } catch (_) { label.textContent = 'Não foi possível copiar'; }
    ta.remove();
  };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(ok, fallback); else fallback();
}

function imgDim(src) { return new Promise(r => { const i = new Image(); i.onload = () => r([i.width, i.height]); i.onerror = () => r(null); i.src = src; }); }

async function baixarPDF() {
  if (!dados || !window.jspdf) { alert('Não foi possível gerar o PDF agora. Verifique sua conexão e tente novamente.'); return; }
  const btn = $('btn-pdf'); btn.disabled = true;
  try {
    const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, M = 18, CW = W - 2 * M; let y = 0;
    const azul = [15, 44, 89], verde = [42, 157, 143], cinza = [90, 98, 110];
    const nova = () => { doc.addPage(); y = M; };
    const ensure = h => { if (y + h > 280) nova(); };
    // cabeçalho
    doc.setFillColor(...azul); doc.rect(0, 0, W, 34, 'F');
    doc.setFillColor(...verde); doc.rect(0, 34, W, 2, 'F');
    doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text('SaneaMap', M, 16);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text('Plataforma cidadã independente • Ilha de Itamaracá (PE)', M, 23);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('DOSSIÊ DA OCORRÊNCIA', W - M, 16, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    doc.text(dados.codigo ? 'Código de registro: ' + dados.codigo : 'Sem código de registro (não publicado)', W - M, 23, { align: 'right' });
    y = 46;
    const secao = t => { ensure(14); doc.setFillColor(232, 238, 246); doc.rect(M, y - 5, CW, 8, 'F');
      doc.setTextColor(...azul); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(t, M + 2, y + 0.8); y += 10; };
    const campo = (k, v) => { doc.setFontSize(10);
      const linhas = doc.splitTextToSize(String(v), CW - 42); ensure(linhas.length * 5 + 2);
      doc.setFont('helvetica', 'bold'); doc.setTextColor(...cinza); doc.text(k, M + 2, y);
      doc.setFont('helvetica', 'normal'); doc.setTextColor(30); doc.text(linhas, M + 42, y); y += linhas.length * 5 + 2; };
    secao('1. Identificação do documento');
    campo('Documento', 'Prova documental de ocorrência de saneamento');
    campo('Emitido em', SM.fmtDataHora(dados.dataISO));
    campo('Código', dados.codigo || 'Não há — registro não publicado no SaneaMap');
    y += 3; secao('2. Ocorrência');
    campo('Categoria', dados.categoria);
    ensure(10); campo('Descrição', dados.descricao);
    y += 3; secao('3. Localização');
    campo('Endereço', (dados.endereco || 'Não identificado automaticamente') + ' • Ilha de Itamaracá/PE');
    if (dados.referencia) campo('Referência', dados.referencia);
    campo('Coordenadas GPS', Number(dados.lat).toFixed(5) + ', ' + Number(dados.lng).toFixed(5));
    campo('Mapa', 'https://www.openstreetmap.org/?mlat=' + dados.lat + '&mlon=' + dados.lng + '#map=18/' + dados.lat + '/' + dados.lng);
    y += 3;
    if (dados.foto) {
      secao('4. Fotografia anexada');
      const dim = await imgDim(dados.foto) || [4, 3];
      let w = Math.min(CW, 120), h = w * dim[1] / dim[0]; if (h > 110) { h = 110; w = h * dim[0] / dim[1]; }
      ensure(h + 8); doc.addImage(dados.foto, 'JPEG', M, y, w, h); y += h + 4;
      doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.setTextColor(...cinza);
      doc.text('Fotografia enviada pelo cidadão no momento do registro (metadados removidos).', M, y); y += 8;
    }
    secao((dados.foto ? '5' : '4') + '. Aviso importante');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(40);
    const aviso = doc.splitTextToSize('Este documento foi organizado pelo SaneaMap, plataforma cidadã independente, a partir das informações fornecidas pelo próprio cidadão. O SaneaMap não é canal oficial da Prefeitura, da Compesa ou do MPPE, e este relatório não representa, por si só, protocolo oficial. Para formalizar a demanda, leve este dossiê ao canal responsável (por exemplo Compesa, Fala.BR ou MPPE).', CW - 4);
    ensure(aviso.length * 4.5); doc.text(aviso, M + 2, y); y += aviso.length * 4.5;
    // rodapé com paginação
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setDrawColor(200); doc.line(M, 287, W - M, 287);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...cinza);
      doc.text('SaneaMap • Documento gerado automaticamente', M, 292); doc.text('Página ' + i + ' de ' + n, W - M, 292, { align: 'right' }); }
    doc.save($('pdf-nome').textContent);
  } catch (e) { console.error(e); alert('Não foi possível gerar o PDF. Tente novamente.'); }
  finally { btn.disabled = false; }
}
