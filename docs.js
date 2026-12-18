// Porta — documentos da Le Brinquet gerados no próprio aparelho
// Contrato (PDF, no modelo do Google Docs da Le Brinquet) e ficha de recreação (Excel)

/* ---------------- leitura das linhas do Google Forms ---------------- */
export const CONTRACT_HEADER = ['Carimbo de data/hora', '🎈Nome do (a) aniversariante:', '📄 Nome completo do responsável pelo contrato:', '🆔 Identidade ou CPF:', '📞 Telefone para contato:', '📝 Qualificação civil:', '📍 Endereço residencial:', '📭 Endereço do evento:', '📅 Data do evento:', '⏰ Horário do início do evento:', '⏰ Horário do fim do evento:', '🛝 Brinquedoteca:', '➕ Serviço Adicional:', 'Como conheceu a Le Brinquet ?', '🏰 Inflável:', '➕ Serviço Adicional: [Row 1]', 'ID Cliente'];
export const RECREATION_HEADER = ['Carimbo de data/hora', 'Quantas crianças confirmadas?', 'Qual a média de idade?', 'Caixa de som com música infantil', 'Hora do Lanchinho', 'Qual a brincadeira que seu filho(a) mais ama e não pode faltar?', 'Podemos fazer tatuagens temporárias?', 'Podemos fazer bolas de sabão?', 'Podemos fazer escultura com balões?', 'Brincadeiras! 🥳', 'Terá alguma outra recreação, como entrada de personagem vivo?', 'Se você tiver algum comentário, sugestão ou informação adicional que gostaria de compartilhar, por favor, escreva aqui!', 'Seu nome'];

const TS_RE = /^\d{2}\/\d{2}\/\d{4} \d{1,2}:\d{2}(:\d{2})?$/;
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();

// Encontra a linha de respostas (começa com o carimbo dd/mm/aaaa hh:mm:ss) e o cabeçalho, se veio junto
export function parseFormPaste(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  let header = null, row = null;
  // a linha pode vir colada depois do cabeçalho na mesma linha (como no exemplo da Daria)
  for (const ln of lines) {
    const cells = ln.split('\t');
    const tsAt = cells.findIndex(c => TS_RE.test(c.trim()));
    if (tsAt > 0 && /carimbo/i.test(cells[0])) { header = cells.slice(0, tsAt).map(clean); row = cells.slice(tsAt).map(c => c.trim()); break }
    if (tsAt === 0) row = cells.map(c => c.trim());
    else if (/carimbo de data/i.test(cells[0])) header = cells.map(clean);
  }
  if (!row) return null;
  const kind = detectKind(row, header);
  if (!kind) return null;
  const H = header && header.length >= 5 ? header : (kind === 'contract' ? CONTRACT_HEADER : RECREATION_HEADER);
  const pairs = H.map((h, i) => [h, row[i] ?? '']).filter(([h]) => h);
  return { kind, header: H, row, pairs };
}
function detectKind(row, header) {
  const h = (header || []).join(' ').toLowerCase();
  if (/respons[aá]vel pelo contrato|cpf|brinquedoteca/.test(h)) return 'contract';
  if (/crian[cç]as confirmadas|brincadeira/.test(h)) return 'recreation';
  const joined = row.join(' ');
  if (row.some(c => /^\d{11}$/.test(c.replace(/\D/g, '')) && c.replace(/\D/g, '').length === 11) && /(rua|r\.|av\.|avenida|estrada|praia|travessa)/i.test(joined)) return 'contract';
  if (row.filter(c => /^(sim|não|nao)$/i.test(c)).length >= 2) return 'recreation';
  return null;
}
const pick = (pairs, re) => { const p = pairs.find(([h]) => re.test(h)); return p ? p[1] : '' };

export function contractFromForm(parsed) {
  const P = parsed.pairs;
  return {
    aniversariante: clean(pick(P, /aniversariante/i)),
    responsavel: clean(pick(P, /respons[aá]vel/i)),
    cpf: clean(pick(P, /cpf|identidade/i)),
    telefone: fmtPhone(pick(P, /telefone/i)),
    qualificacao: clean(pick(P, /qualifica/i)),
    enderecoRes: clean(pick(P, /residencial/i)),
    enderecoEvento: clean(pick(P, /endere[cç]o do evento/i)),
    data: clean(pick(P, /data do evento/i)),
    inicio: hhmm(pick(P, /in[ií]cio/i)),
    fim: hhmm(pick(P, /fim/i)),
    kit: clean(pick(P, /brinquedoteca/i)),
    adicional: [pick(P, /^➕ servi[cç]o adicional:$/i), pick(P, /infl[aá]vel/i), pick(P, /\[row 1\]/i)].map(clean).filter(Boolean).join(', '),
    idCliente: clean(pick(P, /id cliente/i)),
  };
}
const hhmm = s => { const m = String(s || '').match(/(\d{1,2}):(\d{2})/); return m ? m[1].padStart(2, '0') + ':' + m[2] : clean(s) };
function fmtPhone(s) { const d = String(s || '').replace(/\D/g, ''); if (!d) return ''; return d.startsWith('55') ? '+' + d : '+55' + d }

/* ---------------- números por extenso (reais) ---------------- */
const U = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const D = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
function ate999(n) {
  if (n === 0) return '';
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100), r = n % 100, parts = [];
  if (c) parts.push(C[c]);
  if (r) parts.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : ''));
  return parts.join(' e ');
}
export function reaisPorExtenso(v) {
  const inteiro = Math.floor(v + 1e-9), cent = Math.round((v - inteiro) * 100);
  const mil = Math.floor(inteiro / 1000), resto = inteiro % 1000;
  let s = '';
  if (mil) s = (mil === 1 ? 'mil' : ate999(mil) + ' mil');
  if (resto) s += (s ? (resto < 100 || resto % 100 === 0 ? ' e ' : ' ') : '') + ate999(resto);
  if (!s) s = 'zero';
  s += inteiro === 1 ? ' real' : ' reais';
  if (cent) s += ' e ' + ate999(cent) + (cent === 1 ? ' centavo' : ' centavos');
  return s;
}
export const brl = v => 'R$' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export function parseDateBR(s) { const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null }
export const fmtDateBR = d => d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : '';
function horas(a, b) { const t = s => { const m = String(s).match(/(\d{1,2}):(\d{2})/); return m ? +m[1] + m[2] / 60 : null }; const x = t(a), y = t(b); if (x == null || y == null) return null; let h = y - x; if (h <= 0) h += 24; return Math.round(h * 10) / 10 }
const HORAS_EXT = { 1: 'uma', 2: 'duas', 3: 'três', 4: 'quatro', 5: 'cinco', 6: 'seis', 7: 'sete', 8: 'oito' };

/* ---------------- contrato em PDF ---------------- */
const COL = { bg: [0.984, 0.965, 0.953], ink: [0.25, 0.25, 0.25], green: [0.44, 0.55, 0.35], greenL: [0.86, 0.92, 0.82], pink: [0.89, 0.66, 0.64], mint: [0.66, 0.83, 0.80], olive: [0.72, 0.64, 0.42], sand: [0.88, 0.80, 0.68], sage: [0.71, 0.77, 0.63] };

export async function makeContract(d, { PDFLib, fontkit, fetchBytes }) {
  const { PDFDocument, rgb } = PDFLib;
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const [fl, fr, fb, fs] = await Promise.all(['fonts/Montserrat_300Light.ttf', 'fonts/Montserrat_400Regular.ttf', 'fonts/Montserrat_600SemiBold.ttf', 'fonts/DancingScript_600SemiBold.ttf'].map(fetchBytes));
  const F = { light: await pdf.embedFont(fl, { subset: true }), reg: await pdf.embedFont(fr, { subset: true }), bold: await pdf.embedFont(fb, { subset: true }), script: await pdf.embedFont(fs, { subset: true }) };
  pdf.setTitle(`Contrato_Le_Brinquet_${d.responsavel}_${(d.data || '').replace(/\//g, '_')}`);
  pdf.setAuthor('Le Brinquet'); pdf.setCreator('Porta');
  const c = a => rgb(a[0], a[1], a[2]);
  const W = 595.28, H = 841.89, ML = 72, MR = 72, MT = 64, MB = 64, TW = W - ML - MR;
  let page, y;

  function newPage(first) {
    page = pdf.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: c(COL.bg) });
    if (first) decorate(page); else miniDecor(page);
    y = H - (first ? 150 : MT + 10);
  }
  function decorate(p) {
    // bandeirinhas
    const flags = [COL.olive, COL.mint, COL.pink, COL.sage, COL.mint, COL.olive];
    const x0 = 0, step = 26;
    p.drawLine({ start: { x: x0, y: H - 2 }, end: { x: 160, y: H - 24 }, thickness: 0.8, color: c(COL.olive) });
    flags.forEach((col, i) => {
      // coordenadas SVG (y para baixo, a partir do topo)
      const xa = x0 + 4 + i * step, xb = xa + step - 3, ya = 2 + xa * 22 / 160, yb = 2 + xb * 22 / 160;
      p.drawSvgPath(`M ${xa} ${ya} L ${xb} ${yb} L ${(xa + xb) / 2} ${(ya + yb) / 2 + 34} Z`, { x: 0, y: H, color: c(col) });
    });
    // sol no canto
    const cx = W - 22, cy = H - 52;
    const rays = [COL.sage, COL.pink, COL.sand, COL.olive, COL.mint];
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * (0.5 + i / 15), r1 = 44, r2 = 62;
      const x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1, x2 = cx + Math.cos(a) * r2, y2 = cy + Math.sin(a) * r2;
      p.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 5, color: c(rays[i % rays.length]) });
    }
    p.drawCircle({ x: cx, y: cy, size: 38, color: c([0.98, 0.93, 0.80]) });
    // logo LB numa nuvem
    const lx = W / 2, ly = H - 62;
    [[-14, 0, 17], [0, 7, 19], [14, 0, 17], [-6, -9, 15], [8, -9, 15]].forEach(([dx, dy, r]) => p.drawCircle({ x: lx + dx, y: ly + dy, size: r, color: c([0.93, 0.92, 0.90]) }));
    p.drawText('LB', { x: lx - F.script.widthOfTextAtSize('LB', 30) / 2, y: ly - 9, size: 30, font: F.script, color: c(COL.green) });
    const t = 'CONTRATO DE PRESTAÇÃO DE SERVIÇO';
    p.drawText(t, { x: (W - F.reg.widthOfTextAtSize(t, 11.5)) / 2, y: H - 122, size: 11.5, font: F.reg, color: c(COL.green) });
  }
  function miniDecor(p) {
    p.drawLine({ start: { x: ML, y: H - 40 }, end: { x: W - MR, y: H - 40 }, thickness: 0.5, color: c(COL.sage) });
    p.drawText('Le Brinquet', { x: W - MR - F.script.widthOfTextAtSize('Le Brinquet', 13), y: H - 35, size: 13, font: F.script, color: c(COL.green) });
  }
  const ensure = h => { if (y - h < MB) newPage(false) };

  // Parágrafo com trechos (runs) de fontes/cores diferentes, quebra de linha e justificação
  function para(runs, { size = 9.6, lead = 14.2, indent = 0, justify = true, after = 8, highlight = false } = {}) {
    if (typeof runs === 'string') runs = [{ t: runs }];
    const words = [];
    for (const r of runs) {
      const font = F[r.f || 'light'], color = r.color || COL.ink;
      String(r.t).split(/(\s+)/).forEach(w => { if (w === '') return; words.push({ w, font, color, space: /^\s+$/.test(w) }) });
    }
    const maxW = TW - indent, lines = [];
    let cur = [], width = 0;
    for (const tok of words) {
      const tw = tok.font.widthOfTextAtSize(tok.space ? ' ' : tok.w, size);
      if (!tok.space && width + tw > maxW && cur.length) { while (cur.length && cur[cur.length - 1].space) cur.pop(); lines.push(cur); cur = []; width = 0 }
      if (tok.space && !cur.length) continue;
      cur.push({ ...tok, tw }); width += tw;
    }
    while (cur.length && cur[cur.length - 1].space) cur.pop();
    if (cur.length) lines.push(cur);
    lines.forEach((ln, li) => {
      ensure(lead);
      const last = li === lines.length - 1;
      const natural = ln.reduce((a, t) => a + t.tw, 0), spaces = ln.filter(t => t.space).length;
      const extra = justify && !last && spaces ? (maxW - natural) / spaces : 0;
      if (highlight) page.drawRectangle({ x: ML + indent - 2, y: y - 3.2, width: natural + 4, height: size + 4.4, color: c(COL.greenL) });
      let x = ML + indent;
      for (const t of ln) {
        if (t.space) { x += t.tw + extra; continue }
        page.drawText(t.w, { x, y, size, font: t.font, color: c(t.color) });
        x += t.tw;
      }
      y -= lead;
    });
    y -= after;
  }
  function heading(n, title) {
    ensure(46); y -= 6;
    page.drawText(String(n) + '.', { x: ML, y: y - 4, size: 22, font: F.light, color: c(COL.pink) });
    page.drawText(title, { x: ML + (n >= 10 ? 30 : 20), y, size: 9.8, font: F.bold, color: c(COL.green) });
    y -= 26;
  }
  const G = t => ({ t, f: 'bold', color: COL.green });

  // ---------- conteúdo ----------
  const dt = parseDateBR(d.data), dia = dt ? `${fmtDateBR(dt)}, ${SEMANA[dt.getDay()]}` : d.data;
  const h = horas(d.inicio, d.fim);
  const total = Number(d.valorKit || 0) + Number(d.frete || 0);
  newPage(true);
  para([G('CONTRATANTE:')], { after: 1, justify: false });
  [d.responsavel, d.qualificacao, d.cpf && `CPF: ${d.cpf}`, d.enderecoRes && `Endereço:  ${d.enderecoRes}`, d.telefone && `Telefone: ${d.telefone}`].filter(Boolean).forEach((l, i, a) => para(l, { after: i === a.length - 1 ? 10 : 0, justify: false }));
  const cfg = d.cfg || {};
  para([G('CONTRATADA:'), { t: ' ' + (cfg.contratada || 'LE BRINQUET LTDA.') }]);
  para('As partes, acima identificadas, têm, entre si, justo e acertado, o presente Contrato de Prestação de Serviços, que se regerá pelas cláusulas e pelas condições descritas no presente.');

  heading(1, 'OBJETO DO CONTRATO');
  para(`O presente Contrato tem como objeto a contratação do serviço de aluguel de brinquedos e tatames EVA, montagem, desmontagem e monitoria, com duração de ${h ? `${Number.isInteger(h) ? h : String(h).replace('.', ',')} (${HORAS_EXT[h] || h}) horas` : '___ horas'}. O serviço será realizado:`);
  para([{ t: `Dia ${dia}`, f: 'bold' }], { after: 0, justify: false, highlight: true });
  para([{ t: `Endereço: ${d.enderecoEvento}${d.local ? ', ' + d.local : ''}`, f: 'bold' }], { after: 0, justify: false, highlight: true });
  para([{ t: `Horário: ${d.inicio} horas às ${d.fim} horas`, f: 'bold' }], { after: 10, justify: false, highlight: true });
  para('Parágrafo Primeiro: O serviço contratado será realizado de acordo com as informações listadas abaixo:');
  const itens = [
    ['Tipo de evento: ', `Aniversário do(a) ${d.aniversariante}`],
    ['Kit escolhido: ', d.kit],
    ['MONITORIA: ', String(d.monitoria ?? 1)],
    ['Serviço adicional: ', d.adicional || 'N/A'],
    ['FRETE: ', `cobrado à parte, no valor de ${brl(d.frete)}.`],
  ];
  itens.forEach(([k, v], i) => para([{ t: `${i + 1}.  ` }, G(k), { t: v }], { indent: 14, after: 0, justify: false }));
  para([{ t: '6.  ' }, G('Brinquedos:')], { indent: 14, after: 2, justify: false });
  const toys = String(d.brinquedos || '').split(/\n|;/).map(s => s.trim()).filter(Boolean);
  // brinquedos em 3 colunas, como no modelo
  const colW = (TW - 30) / 3;
  for (let i = 0; i < toys.length; i += 3) {
    ensure(14);
    toys.slice(i, i + 3).forEach((t, j) => {
      let s = t, sz = 9.2;
      while (F.light.widthOfTextAtSize(s, sz) > colW - 6 && sz > 7) sz -= 0.3;
      page.drawText(s, { x: ML + 30 + j * colW, y, size: sz, font: F.light, color: c(COL.ink) });
    });
    y -= 14;
  }
  y -= 8;

  heading(2, 'REMUNERAÇÃO');
  const parc = (d.parcelas || []).filter(p => Number(p.valor) > 0);
  para(`Pela realização do serviço, acima descrito, o CONTRATANTE compromete-se a pagar à CONTRATADA os valores de: ${brl(d.valorKit)} (${reaisPorExtenso(Number(d.valorKit || 0))}) referentes ao kit escolhido; ${brl(d.frete)} (${reaisPorExtenso(Number(d.frete || 0))}) referentes ao serviço de frete, a serem quitados, antes da data da festa, da seguinte forma:`);
  parc.forEach((p, i) => para(`${brl(p.valor)} (${reaisPorExtenso(Number(p.valor))}) ${i === 0 ? 'no ato da assinatura do contrato para reserva da data' : 'até ' + p.ate};`, { after: 2, justify: false }));
  if (parc.length && Math.abs(parc.reduce((a, p) => a + Number(p.valor), 0) - total) > 0.009) para(`Valor total: ${brl(total)}.`, { after: 2 });
  y -= 6;
  para([G('Dados bancários:')], { after: 2, justify: false });
  (cfg.banco || []).forEach((l, i, a) => para(l, { after: i === a.length - 1 ? 8 : 0, justify: false }));

  heading(3, 'CASO DE CANCELAMENTO');
  para('Caso a CONTRATANTE queira cancelar o serviço da CONTRATADA, esta deve ser comunicada até 15 (quinze) dias antes da data reservada. O valor integral investido até o momento ficará como crédito para serviços futuros, sujeito a valores atualizados na nova contratação. O crédito terá validade de 12 (doze) meses, a contar da data da primeira contratação. Em caso de cancelamento com menos de 15 (quinze) dias de antecedência o valor pago não será reembolsado.');
  para('Parágrafo Segundo: Caso o descumprimento do contrato seja causado pela CONTRATADA, o valor pago será devolvido com acréscimo de 10% (dez por cento) a título de multa.');

  heading(4, 'CONDIÇÕES GERAIS');
  [
    'O CONTRATANTE se responsabiliza em enviar fotos e vídeos do lugar que deseja montar o espaço Le Brinquet;',
    'Cabe à CONTRATANTE providenciar (e arcar com os custos de) todas as autorizações para montagem do espaço Le Brinquet, seja em casa de festas, parques, churrasqueiras, play, etc e enviar uma cópia da autorização para a contratada;',
    'Não será permitida a inclusão de outros brinquedos que não sejam da CONTRATADA no espaço Le Brinquet.',
    'Cabe à CONTRATANTE providenciar a liberação da equipe para montagem com 2 horas de antecedência do evento.',
    'O local escolhido pela CONTRATANTE para montagem deve ser plano, estar vazio e limpo.',
    'Em festas ao ar livre, é ideal que o espaço seja montado na sombra, ou sob ombrelones, pois os tatames são de EVA e se expostos ao Sol podem esquentar muito e deformar. Caso a previsão do dia for de chuva, precisamos de um plano B com área totalmente coberta.',
    'Não é permitida a entrada de crianças molhadas no espaço Le Brinquet, pois a água danifica os brinquedos e torna o espaço escorregadio.',
    'Não é permitido apoiar nos brinquedos, copos, pratos, ou qualquer outro objeto de vidro que possa quebrar',
    'Caso ocorram danos ou perdas, causados à algum de nossos brinquedos ou estrutura (se for usado de forma imprudente mesmo sendo orientado pela monitora e aos pais) será repassado um orçamento para a CONTRATANTE, para que ele possa arcar com os custos. Se o dano for irreparável, será cobrado o valor total do brinquedo danificado, para que o mesmo possa ser reposto.',
    'É de responsabilidade da CONTRATADA garantir que os brinquedos estejam em perfeitas condições de uso e segurança.',
    'Não é permitida a entrada de animais de estimação na área de tatames da Le Brinquet. Caso isso ocorra, será cobrada da CONTRATANTE uma taxa de R$200 para limpeza e possíveis reparos.',
    'Caso o espaço disponibilizado não seja o suficiente para a montagem dos itens contratados, o kit poderá ser ajustado por conta da CONTRATADA.',
    'HORA EXTRA: Em caso de solicitação antecipada (até 48h antes do início da festa) será cobrado 20% do valor total do kit; Em caso de solicitação no dia da festa (sujeito à disponibilidade) será cobrado 30% do valor total do kit.',
    'Por questões de segurança e preservação dos brinquedos, não é permitido o uso de pintura facial, spray para cabelo, pó colorido ou fumaça de chá revelação no interior dos infláveis.',
  ].forEach(t => para('.  ' + t, { indent: 14, after: 3 }));
  para('É necessário que haja uma tomada elétrica com tensão de 110/220 Volts (dependendo do inflável) disponível próxima ao local de montagem.', { indent: 14, after: 3 });
  para('A capacidade máxima de pessoas em cada brinquedo deve ser respeitada conforme orientação do monitor responsável.', { indent: 14, after: 3 });
  para('.  Caso a CONTRATANTE decida por mudar o lugar da brinquedoteca já montada pela CONTRATADA, a mesma deverá avisar imediatamente a CONTRATADA por meio de contato telefônico. A mudança só poderá ser feita se o local for seguro para as crianças e mediante o pagamento da taxa de R$100,00 (cem reais). Se a mudança de local da brinquedoteca, já montada, se dê por motivos de adequação à segurança das crianças, caso fortuito ou de força maior, a CONTRATANTE estará isenta do pagamento da taxa informada.', { indent: 14 });
  para('Parágrafo único. Havendo descumprimento às condições estabelecidas nesta cláusula, incidirá multa equivalente a 10% do valor total deste contrato.');

  heading(5, 'MONITORAS');
  [
    'As monitoras serão responsáveis por fiscalizar o espaço, organizar, higienizar, orientar adultos e crianças quanto às regras de uso, garantindo o bom uso dos brinquedos.',
    'É indispensável a presença e supervisão de um adulto junto a cada criança, pois as monitoras não estão autorizadas a se responsabilizarem pelo cuidado de cada criança individualmente. Não nos responsabilizamos por eventuais acidentes ocorridos no espaço ou intercorrências ocasionadas por uso inadequado dos brinquedos.',
    'Não é permitido em qualquer tipo de evento contratado, deixar crianças sob a responsabilidade das monitoras.',
    'Normalmente são muitas as crianças no espaço, não sendo possível dedicar atenção individualizada às crianças.',
  ].forEach((t, i) => para(`${i + 1}. ${t}`, { indent: 14, after: 3 }));

  heading(6, 'USO DA IMAGEM');
  para('Aproveitamos para registrar a autorização para possível uso das fotos tiradas do seu evento, na divulgação da nossa marca, exclusivamente nas nossas redes sociais. Essa autorização é concedida a título gratuito, abrangendo o uso das imagens acima mencionadas nas redes sociais da Le Brinquet.');

  heading(7, 'FORO COMPETENTE');
  para('Para dirimir quaisquer controvérsias oriundas deste Contrato, as PARTES elegem o foro da Comarca Do Rio de Janeiro/RJ, renunciando a qualquer outro, por mais privilegiado que seja.');
  para('E por estarem justos e acordados, as PARTES assinam o presente instrumento perante as testemunhas abaixo.', { after: 16 });
  para(`Rio de Janeiro, ${d.dataContrato || fmtDateBR(new Date())}.`, { after: 46, justify: false });
  ensure(90);
  const sig = (label, x) => { page.drawLine({ start: { x, y }, end: { x: x + 200, y }, thickness: 0.6, color: c(COL.ink) }); page.drawText(label, { x: x + (200 - F.light.widthOfTextAtSize(label, 8.5)) / 2, y: y - 13, size: 8.5, font: F.light, color: c(COL.ink) }) };
  sig(`(CONTRATANTE - ${d.responsavel})`, ML);
  sig('(CONTRATADA – LE BRINQUET)', W - MR - 200);

  // numeração das páginas
  const pages = pdf.getPages();
  pages.forEach((p, i) => { const t = `${i + 1} / ${pages.length}`; p.drawText(t, { x: W - MR - F.light.widthOfTextAtSize(t, 8), y: 30, size: 8, font: F.light, color: c(COL.sage) }) });
  return pdf.save();
}
export const contractFileName = d => `Contrato_Le_Brinquet_${d.responsavel}_${(d.data || '').replace(/\//g, '_')}.pdf`;

/* ---------------- ficha de recreação (Excel) ---------------- */
const xesc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const STYLES = `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="0"/><fonts count="7"><font><name val="Calibri"/><family val="2"/><color theme="1"/><sz val="11"/><scheme val="minor"/></font><font><name val="Montserrat"/><b val="1"/><sz val="13"/></font><font><name val="Arial"/><b val="1"/><sz val="11"/></font><font><name val="Montserrat"/><color rgb="FFFFFFFF"/><sz val="10"/></font><font><name val="Arial"/><b val="1"/><sz val="10"/></font><font><name val="Arial"/><sz val="10"/></font><font><name val="Arial"/><i val="1"/><color rgb="FF9E9E9E"/><sz val="10"/></font></fonts><fills count="4"><fill><patternFill/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF8C997D"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" applyAlignment="1" xfId="0"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="3" fillId="2" borderId="1" applyAlignment="1" xfId="0"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="4" fillId="3" borderId="1" applyAlignment="1" xfId="0"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="5" fillId="0" borderId="1" applyAlignment="1" xfId="0"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="6" fillId="0" borderId="1" applyAlignment="1" xfId="0"><alignment horizontal="center" vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
const rowH = (label, value) => Math.max(22, Math.ceil(Math.max(String(label).length / 28, String(value).length / 38)) * 15 + 6);

export async function makeRecreationXlsx(f, { JSZip }) {
  // f = { mae, quando, endereco, pairs: [[pergunta, resposta], ...], recreador }
  const sheetName = (f.mae || 'Recreação').split(' ')[0].replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Recreação';
  const cell = (ref, v, s) => v === '' || v == null ? `<c r="${ref}" s="${s}"/>` : (/^\d+$/.test(String(v)) ? `<c r="${ref}" s="${s}" t="n"><v>${v}</v></c>` : `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xesc(v)}</t></is></c>`);
  const rows = [
    `<row r="1">${cell('B1', `Recreação · ${f.mae}`, 1)}</row>`,
    `<row r="2">${cell('C2', f.recreador || f.mae, 2)}</row>`,
  ];
  const top = f.local === false ? [['Mãe / festa', f.mae, 4]] : [['Mãe / festa', f.mae, 4], ['Data e horário', f.quando, 4], ['Endereço', f.endereco, 4]];
  const lines = [...top, ...f.pairs.filter(([q]) => q).map(([q, a]) => [q, a, 5])];
  lines.forEach(([q, a, s], i) => { const r = i + 3; rows.push(`<row r="${r}" ht="${rowH(q, a)}" customHeight="1">${cell('B' + r, q, 3)}${cell('C' + r, a ?? '', s)}</row>`) });
  const last = lines.length + 2;
  const sheet = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="B1:C${last}"/><sheetViews><sheetView workbookViewId="0"><pane xSplit="2" ySplit="2" topLeftCell="C3" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><sheetFormatPr baseColWidth="8" defaultRowHeight="15"/><cols><col width="3" customWidth="1" min="1" max="1"/><col width="30" customWidth="1" min="2" max="2"/><col width="40" customWidth="1" min="3" max="3"/></cols><sheetData>${rows.join('')}</sheetData><pageMargins left="0.75" right="0.75" top="1" bottom="1" header="0.5" footer="0.5"/></worksheet>`;
  const z = new JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  z.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xesc(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  z.file('xl/styles.xml', STYLES);
  z.file('xl/worksheets/sheet1.xml', sheet);
  return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
export const recreationFileName = (f, ext = 'xlsx') => {
  const m = String(f.quando || '').match(/(\d{1,2})\/(\d{1,2})/);
  return `Recreacao - ${f.mae}${m ? ' ' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0') : ''}.${ext}`.replace(/[\\/:*?"<>|]/g, '');
};
export const RECREATION_QUESTIONS = RECREATION_HEADER.filter(h => !/carimbo|seu nome/i.test(h));

/* ---------------- ficha de recreação (PDF, mesmo layout da planilha) ---------------- */
// Título, nome do recreador, e a tabela de duas colunas: pergunta em verde-sálvia com letra branca,
// resposta centralizada; as 3 primeiras respostas (mãe, data, endereço) em cinza e negrito.
export async function makeRecreationPdf(f, { PDFLib, fontkit, fetchBytes }) {
  const { PDFDocument, rgb } = PDFLib;
  const pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit);
  const [fr, fb] = await Promise.all(['fonts/Montserrat_400Regular.ttf', 'fonts/Montserrat_600SemiBold.ttf'].map(fetchBytes));
  const R = await pdf.embedFont(fr, { subset: true }), B = await pdf.embedFont(fb, { subset: true });
  const hex = h => rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255);
  const VERDE = hex('8C997D'), CINZA = hex('F2F2F2'), BORDA = hex('BFBFBF'), TINTA = hex('222222'), VAZIO = hex('9E9E9E');
  const W = 595.28, H = 841.89, M = 48, C1 = 205, C2 = W - 2 * M - C1, PAD = 6, LH = 12.5;
  const wrap = (text, font, size, width) => {
    const out = [];
    const clean = String(text ?? '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/ +$/gm, '');
    for (const para of clean.split('\n')) {
      let line = '';
      for (const w of para.split(/\s+/).filter(Boolean)) {
        const t = line ? line + ' ' + w : w;
        if (font.widthOfTextAtSize(t, size) <= width) { line = t; continue }
        if (line) out.push(line);
        line = w;
        while (font.widthOfTextAtSize(line, size) > width) { let k = line.length; while (k > 1 && font.widthOfTextAtSize(line.slice(0, k), size) > width) k--; out.push(line.slice(0, k)); line = line.slice(k) }
      }
      out.push(line);
    }
    return out.length ? out : [''];
  };
  let page = pdf.addPage([W, H]), y = H - M;
  const head = () => {
    page.drawText(`Recreação · ${f.mae || ''}`, { x: M, y: y - 14, size: 13, font: B, color: TINTA }); y -= 30;
    const rec = f.recreador || f.mae || '';
    if (rec) { const w = B.widthOfTextAtSize(rec, 11); page.drawText(rec, { x: M + C1 + (C2 - w) / 2, y: y - 11, size: 11, font: B, color: TINTA }) }
    y -= 24;
  };
  head();
  const top = f.local === false ? [['Mãe / festa', f.mae, 'top']] : [['Mãe / festa', f.mae, 'top'], ['Data e horário', f.quando, 'top'], ['Endereço', f.endereco, 'top']];
  const lines = [...top, ...f.pairs.filter(([q]) => q).map(([q, a]) => [q, a, 'body'])];
  for (const [q, a, kind] of lines) {
    const ql = wrap(q, R, 9.5, C1 - 2 * PAD), empty = !String(a ?? '').trim();
    const af = kind === 'top' ? B : R, al = wrap(empty ? (kind === 'top' ? 'preencher' : '') : a, af, 10, C2 - 2 * PAD);
    const h = Math.max(24, Math.max(ql.length, al.length) * LH + 2 * PAD);
    if (y - h < M) { page = pdf.addPage([W, H]); y = H - M }
    page.drawRectangle({ x: M, y: y - h, width: C1, height: h, color: VERDE, borderColor: BORDA, borderWidth: 0.6 });
    page.drawRectangle({ x: M + C1, y: y - h, width: C2, height: h, color: kind === 'top' ? CINZA : rgb(1, 1, 1), borderColor: BORDA, borderWidth: 0.6 });
    const qy = y - (h - ql.length * LH) / 2 - 9.5;
    ql.forEach((t, i) => page.drawText(t, { x: M + PAD, y: qy - i * LH, size: 9.5, font: R, color: rgb(1, 1, 1) }));
    const ay = y - (h - al.length * LH) / 2 - 10;
    al.forEach((t, i) => { const w = af.widthOfTextAtSize(t, 10); page.drawText(t, { x: M + C1 + (C2 - w) / 2, y: ay - i * LH, size: 10, font: af, color: empty ? VAZIO : TINTA }) });
    y -= h;
  }
  pdf.setTitle(`Recreação · ${f.mae || ''}`);
  return pdf.save();
}

/* ---------------- achar a festa de cada ficha de recreação ---------------- */
// O formulário de recreação só traz o nome da mãe. A festa (endereço, data, horário)
// vem do formulário de contrato da mesma pessoa, ou de uma mensagem que cite o nome dela.
const STOP = new Set(['de', 'da', 'do', 'dos', 'das', 'e', 'mae', 'mamae', 'sra', 'dona', 'festa', 'aniversario']);
export function nameTokens(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w => w.length > 1 && !STOP.has(w));
}
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export function festaWhen(data, inicio, fim) {
  const dt = parseDateBR(data); if (!dt) return '';
  const h = s => { const m = String(s || '').match(/(\d{1,2})(?::(\d{2}))?/); return m ? (+m[1]) + 'h' + (m[2] && m[2] !== '00' ? m[2] : '') : '' };
  const dm = String(dt.getDate()).padStart(2, '0') + '/' + String(dt.getMonth() + 1).padStart(2, '0');
  return [DIAS[dt.getDay()], dm, [h(inicio), h(fim)].filter(Boolean).join(' - ')].filter(Boolean).join(' ');
}
// candidates: [{ names: [texto...], endereco, quando, data: Date|null, fonte }]
// Retorna { match, score, ambiguous: [cands] }. Exige o primeiro nome igual; sobrenome desempata.
export function findFesta(nome, candidates, ref = new Date()) {
  const q = nameTokens(nome); if (!q.length) return { match: null, ambiguous: [] };
  const scored = [];
  for (const c of candidates) {
    if (!c.endereco) continue;
    const toks = new Set(c.names.flatMap(nameTokens));
    if (!toks.has(q[0])) continue;                       // primeiro nome obrigatório
    let s = 2; for (const t of q.slice(1)) if (toks.has(t)) s += 1;
    if (c.fonte === 'contrato') s += 0.5;                 // contrato é a fonte mais confiável
    if (c.data && c.data >= new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - 1)) s += 0.25; // festa ainda não passou
    scored.push({ c, s });
  }
  if (!scored.length) return { match: null, ambiguous: [] };
  scored.sort((a, b) => b.s - a.s);
  const top = scored[0], rivals = scored.filter(x => x.s === top.s && x.c.endereco.toLowerCase() !== top.c.endereco.toLowerCase());
  if (rivals.length) return { match: null, ambiguous: [top, ...rivals].map(x => x.c) };
  return { match: top.c, score: top.s, ambiguous: [] };
}

/* ---------------- acervo (lista de separação de brinquedos) ---------------- */
// Lê a planilha "Acervo LB" (.xlsx exportado do Google) e monta o acervo de cada cliente
// com a mesma regra da aba "Kits - Separação": base do kit + brinquedos pela posição + itens de cada brinquedo.
const unx = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
const colIdx = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1 };
async function readSheets(bytes, JSZip, wanted) {
  const z = await JSZip.loadAsync(bytes);
  const wb = await z.file('xl/workbook.xml').async('string');
  const rels = await z.file('xl/_rels/workbook.xml.rels').async('string');
  const relMap = {}; for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) { const id = m[0].match(/Id="([^"]+)"/)?.[1], t = m[0].match(/Target="([^"]+)"/)?.[1]; if (id && t) relMap[id] = t.replace(/^\/?(xl\/)?/, 'xl/') }
  const ssF = z.file('xl/sharedStrings.xml'), ss = [];
  if (ssF) for (const m of (await ssF.async('string')).matchAll(/<si>([\s\S]*?)<\/si>/g)) ss.push(unx([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')));
  const out = {};
  for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
    const name = unx(m[0].match(/name="([^"]+)"/)?.[1] || ''), rid = m[0].match(/r:id="([^"]+)"/)?.[1];
    if (!wanted.includes(name) || !relMap[rid]) continue;
    const xml = await z.file(relMap[rid]).async('string'), rows = [];
    for (const rm of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const row = [];
      for (const cm of (rm[1] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const at = cm[1], body = cm[2] || '', ref = at.match(/r="([A-Z]+\d+)"/)?.[1], t = at.match(/t="([^"]+)"/)?.[1];
        if (!ref) continue;
        const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        let val = null;
        if (t === 's') val = ss[+v] ?? null;
        else if (t === 'inlineStr') val = unx([...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(''));
        else if (t === 'str' || t === 'e') val = v != null ? unx(v) : null;
        else if (v != null) val = Number(v);
        row[colIdx(ref)] = val;
      }
      rows.push(row);
    }
    out[name] = rows;
  }
  return out;
}
const anorm = s => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
const xlDate = n => { if (typeof n !== 'number' || n < 30000 || n > 80000) return null; const d = new Date(Math.round((n - 25569) * 864e5)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}` };
// Dados compactos (só o que o acervo precisa) — cabem no aparelho.
export async function readAcervoXlsx(bytes, { JSZip }, desde = '') {
  return parseAcervo(await readSheets(bytes, JSZip, ['Cadastro Brinquedos', 'Cadastro Itens', 'Reservas', 'Cadastro Kits']), desde);
}
export const ABAS_ACERVO = ['Cadastro Brinquedos', 'Cadastro Itens', 'Reservas', 'Cadastro Kits'];
// S = { aba: linhas } — do Excel enviado ou direto do Google Sheets
export function parseAcervo(S, desde = '') {
  for (const n of ['Cadastro Brinquedos', 'Cadastro Itens', 'Reservas', 'Cadastro Kits']) if (!S[n]) throw new Error(`a planilha não tem a aba "${n}". É a planilha Acervo LB?`);
  const kits = {}, comp = {};
  for (const r of S['Cadastro Kits'].slice(1)) {
    if (r[5]) kits[anorm(r[5])] = [Number(r[6]) || 0, Number(r[7]) || 0];
    if (r[0] && r[1]) (comp[anorm(r[0])] ??= {})[String(r[1]).trim()] = Number(r[2]) || 0;
  }
  const pos = {}, codByName = {}, cat = {};
  for (const r of S['Cadastro Brinquedos'].slice(1)) if (r[0] && r[5]) { codByName[anorm(r[3])] = r[5]; pos[r[5]] = typeof r[6] === 'number' ? r[6] : 999 }
  const itens = {};
  for (const r of S['Cadastro Itens'].slice(1)) if (r[1] && r[2]) (itens[r[2]] ??= []).push(String(r[1]).trim());
  const reservas = [];
  S['Reservas'].slice(3).forEach((r, i) => {
    const data = xlDate(r[0]);
    if (!data || !r[2] || !r[4] || data < desde) return;
    const brinq = String(r[4]).trim();
    if (r[6]) cat[brinq] = String(r[6]).trim();
    reservas.push({ i, data, cliente: String(r[2]).trim(), kit: r[3] ? String(r[3]).trim() : '', brinquedo: brinq, cod: r[11] || codByName[anorm(brinq)] || '' });
  });
  const usados = new Set(reservas.map(r => r.cod));
  const posU = {}, itensU = {}; for (const c of usados) { if (c in pos) posU[c] = pos[c]; if (itens[c]) itensU[c] = itens[c] }
  return { v: 1, kits, comp, pos: posU, itens: itensU, cat, reservas, lidoEm: Date.now() };
}
export function acervoDias(D) {
  const m = new Map(); for (const r of D.reservas) { if (!m.has(r.data)) m.set(r.data, new Set()); m.get(r.data).add(r.cliente) }
  return [...m].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([data, s]) => ({ data, clientes: s.size }));
}
export function acervoDoDia(D, data) {
  const by = new Map(); for (const r of D.reservas) if (r.data === data) { if (!by.has(r.cliente)) by.set(r.cliente, []); by.get(r.cliente).push(r) }
  return [...by].map(([cliente, rs]) => {
    const kit = (rs.find(r => r.kit) || {}).kit || '', linhas = [], k = D.kits[anorm(kit)];
    if (kit && k) linhas.push(['base', 'Cavalete Madeira'], ['base', `${k[0]} placas de EVA`], ['base', 'Bordas'], ['base', 'Sapateira'], ['base', 'Itens da Sapateira'], ['base', 'Kit Limpeza'], ['base', `${k[1]} unifrme(s)`], ['base', `${k[1]} croc's`]);
    for (const r of [...rs].sort((a, b) => ((D.pos[a.cod] ?? 999) - (D.pos[b.cod] ?? 999)) || a.i - b.i)) {
      const nome = r.brinquedo.includes(' - ') ? r.brinquedo.slice(0, r.brinquedo.lastIndexOf(' - ')).trim() : r.brinquedo;
      linhas.push(['brinquedo', nome]); for (const it of D.itens[r.cod] || []) linhas.push(['item', it]);
    }
    // conferência: a reserva fecha com a composição do kit?
    const alertas = [], need = D.comp[anorm(kit)];
    if (!kit) alertas.push('sem kit, só adicionais');
    else if (need) {
      const c = {}; for (const r of rs) { const g = D.cat[r.brinquedo]; if (g) c[g] = (c[g] || 0) + 1 }
      for (const g of Object.keys(need)) if ((c[g] || 0) !== need[g]) alertas.push(`${g}: tem ${c[g] || 0}, o kit pede ${need[g]}`);
    }
    return { cliente, kit, data, linhas, alertas };
  });
}
export async function makeAcervoPdf(lista, { PDFLib, fontkit, fetchBytes }) {
  const { PDFDocument, rgb } = PDFLib;
  const pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit);
  const [fr, fb] = await Promise.all(['fonts/Montserrat_400Regular.ttf', 'fonts/Montserrat_600SemiBold.ttf'].map(fetchBytes));
  const R = await pdf.embedFont(fr, { subset: true }), B = await pdf.embedFont(fb, { subset: true });
  const CINZA = rgb(0.949, 0.949, 0.949), BORDA = rgb(0.62, 0.62, 0.62), TINTA = rgb(0.13, 0.13, 0.13), MUDO = rgb(0.47, 0.47, 0.47);
  const W = 595.28, H = 841.89, x0 = 150, rh = 17;
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const clean = s => String(s ?? '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '');
  for (const a of lista) {
    let page = pdf.addPage([W, H]), y = H - 70;
    const [yy, mm, dd] = a.data.split('-'), dow = DIAS[new Date(+yy, mm - 1, +dd).getDay()];
    const head = (lbl, val, bold) => {
      page.drawText(lbl, { x: x0, y, size: 11, font: R, color: TINTA });
      page.drawRectangle({ x: x0 + 55, y: y - 5, width: 190, height: 18, color: CINZA });
      const f = bold ? B : R, t = clean(val), w = f.widthOfTextAtSize(t, 11);
      page.drawText(t, { x: bold ? x0 + 150 - w / 2 : x0 + 60, y, size: 11, font: f, color: TINTA }); y -= 20;
    };
    head('Cliente', a.cliente); head('Kit:', a.kit || '—', true); head('Data:', `${dd}/${mm}/${yy}`, true);
    page.drawText(`${dow} · ${a.linhas.filter(l => l[0] === 'brinquedo').length} brinquedos · ${a.linhas.length} itens para conferir`, { x: x0, y: y - 2, size: 8.5, font: R, color: MUDO }); y -= 22;
    // sempre 1 página por cliente: até caber, linha normal; depois encolhe; lista muito longa vira 2 colunas
    const n = a.linhas.length, avail = y - 36;
    let cols = 1, h = Math.min(rh, avail / Math.max(n, 1));
    if (h < 11) { cols = 2; h = Math.min(rh, avail / Math.ceil(n / 2)) }
    const fs = Math.max(6.5, Math.min(10.5, h * 0.62)), box = cols === 1 ? 40 : 22, colW = cols === 1 ? 246 : 228;
    const left = cols === 1 ? x0 : 60, gap = 18, perCol = Math.ceil(n / cols), top = y;
    a.linhas.forEach(([tipo, txt], k) => {
      const c = Math.floor(k / perCol), cx = left + c * (colW + gap), cy = top - (k % perCol) * h;
      page.drawRectangle({ x: cx, y: cy - h * 0.25, width: box, height: h, borderColor: BORDA, borderWidth: 0.6, color: rgb(1, 1, 1) });
      if (tipo !== 'item') page.drawRectangle({ x: cx + box + 6, y: cy - h * 0.25, width: colW - box - 6, height: h, color: CINZA });
      let t = clean(txt); const f = tipo === 'brinquedo' ? B : R, maxW = colW - box - 14 - (tipo === 'item' ? 10 : 0);
      while (t.length > 3 && f.widthOfTextAtSize(t, fs) > maxW) t = t.slice(0, -2) + '…';
      page.drawText(t, { x: cx + box + 12 + (tipo === 'item' ? 10 : 0), y: cy - h * 0.25 + (h - fs) / 2 + fs * 0.22, size: fs, font: f, color: TINTA });
    });
  }
  pdf.setTitle(lista[0] ? `Acervo ${lista[0].data.split('-').reverse().join('/')}` : 'Acervo');
  return pdf.save();
}
/* ---------------- relatório da logística: o mesmo "exportar em PDF" da planilha (cores, fontes, larguras, faixas por dia, alerta colorido) ---------------- */
// Larguras, cores e fontes copiadas da aba "Logística" (colunas A até Y, de Data até Observações). Arial da planilha = Helvetica no PDF (mesmas medidas).
const LOG_HEX = h => [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
const LOG_SEM = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
const hv = v => v == null || v === '' || Number.isNaN(v) ? '' : fHM(v);
const LOG_COLS = [
  // [cabeçalho, largura (Excel), alinhamento, negrito, cor do texto, fundo fixo, valor]
  ['Data', 10.13, 'c', true, null, null, f => { if (!f.data) return ''; const [y, m, d] = f.data.split('-'); return `${LOG_SEM[new Date(+y, m - 1, +d).getDay()]} ${d}/${m}` }],
  ['Começa', 7.88, 'c', false, null, null, f => hv(f.inicio)], ['Termina', 13, 'c', false, null, null, f => hv(f.fim)],
  ['Festa', 21.38, 'l', false, null, null, f => f.festa], ['Endereço', 22.63, 'l', false, null, null, f => f.endereco], ['Bairro', 13.25, 'c', false, null, null, f => f.bairro],
  ['Kit', 13, 'c', false, null, null, f => f.kit], ['Serviços adicionais', 21.38, 'l', false, null, null, f => f.servicos], ['Procurar quem na festa', 16.38, 'l', false, null, null, f => f.procurar],
  ['Liberação mãe', 9.13, 'c', false, null, null, f => f.liberacao != null ? hv(f.liberacao) : (f.liberacaoTxt || '')],
  ['Monitoras', 23.88, 'l', false, null, null, f => f.monitoras], ['Recreadores', 16.38, 'l', false, null, null, f => f.recreadores], ['Montagem (quem monta)', 18.88, 'c', false, null, null, f => f.montagem],
  ['Motorista (ida)', 10.75, 'c', false, null, null, f => f.motoIda], ['Motorista (volta)', 13, 'c', false, null, null, f => f.motoVolta],
  ['Tempo total de montagem', 9.88, 'c', false, null, 'F2F2F2', f => f.tempoMont != null && f.tempoMont !== '' ? hv(f.tempoMont) : ''],
  ['Brinquedoteca pronta', 11.13, 'c', true, null, 'F2F2F2', f => hv(f.pronta)], ['Hora montagem (início)', 13, 'c', true, null, null, f => hv(f.montIni)],
  ['Hora montagem (fim)', 12, 'c', true, null, null, f => hv(f.montFim)], ['Motorista chega ao depósito', 13, 'c', true, '6B3D8E', null, f => hv(f.deposito)],
  ['Trajeto (Google Maps)', 10.38, 'c', false, null, 'F2F2F2', f => f.trajeto != null ? hv(f.trajeto) : ''], ['Chegada na festa', 10.75, 'c', true, null, 'F2F2F2', f => hv(f.chegada)],
  ['Busca na festa', 9.88, 'c', false, null, 'F2F2F2', f => hv(f.busca)], ['Alerta', 22.63, 'c', false, null, null, f => f.alerta || ''], ['Observações', 27.63, 'l', false, null, null, f => f.obs || ''],
];
const LOG_GRUPOS = [['FESTA', 0, 9, '1E3863', 'D8E0F2', 'arial'], ['EQUIPE', 10, 14, '0A6D6D', 'D6EDED', 'arial'], ['MONTAGEM E FRETE', 15, 22, '6B3D8E', 'E5DDEF', 'mont'], ['CONFERÊNCIA', 23, 24, '595959', 'E8E5E5', 'mont']];
const LOG_FAIXA = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 17, 18, 24]);   // colunas que ganham o azulzinho nos dias alternados (formatação condicional da planilha)
export async function makeLogisticaPdf(festas, { PDFLib, fontkit, fetchBytes }, { titulo = 'Logística', desloc = {}, papel = 'A4' } = {}) {
  const { PDFDocument, rgb, StandardFonts } = PDFLib;
  const pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit);
  const [fr, fb] = await Promise.all(['fonts/Montserrat_400Regular.ttf', 'fonts/Montserrat_600SemiBold.ttf'].map(fetchBytes));
  const MR = await pdf.embedFont(fr, { subset: true }), MB = await pdf.embedFont(fb, { subset: true });
  const AB = await pdf.embedFont(StandardFonts.HelveticaBold);
  const C = h => rgb(...LOG_HEX(h));
  const [W, H] = papel === 'A3' ? [1190.55, 841.89] : [841.89, 595.28], M = 18;
  // escala "ajustar à largura", como a exportação da planilha: largura Excel -> pixels (7 px por caractere + 5) -> pontos
  const px = LOG_COLS.map(c => Math.round(c[1] * 7 + 5)), tot = px.reduce((n, v) => n + v, 0), k = (W - 2 * M) / (tot * 0.75);
  const larg = px.map(v => v * 0.75 * k), fs = 9 * k, fsG = 10 * k, pad = 3 * k, lh = fs * 1.28;
  const limpa = s => String(s ?? '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/[ \t]+/g, ' ').trim();
  const seguro = (font, t) => font === AB ? t.replace(/[^\x20-\x7E\u00A0-\u00FF—–…’‘“”•]/g, '') : t;
  const quebra = (txt, font, size, w) => {
    const out = [];
    for (const par of limpa(txt).split(/\n/)) {
      let cur = '';
      for (const p of par.split(' ')) {
        if (!p) continue;
        const t = cur ? cur + ' ' + p : p;
        if (font.widthOfTextAtSize(seguro(font, t), size) <= w) { cur = t; continue }
        if (cur) out.push(cur);
        cur = p; while (cur.length > 1 && font.widthOfTextAtSize(seguro(font, cur), size) > w) { let i = cur.length - 1; while (i > 1 && font.widthOfTextAtSize(seguro(font, cur.slice(0, i)), size) > w) i--; out.push(cur.slice(0, i)); cur = cur.slice(i) }
      }
      if (cur) out.push(cur);
    }
    return out;
  };
  const texto = (page, t, font, size, x, w, yTopo, h, nLinhas, idx, alin, cor) => {
    const s = seguro(font, t), tw = font.widthOfTextAtSize(s, size), bloco = nLinhas * lh;
    const xx = alin === 'c' ? x + (w - tw) / 2 : x + pad;
    const yy = yTopo - (h - bloco) / 2 - lh * (idx + 1) + (lh - size) / 2 + size * 0.2;
    page.drawText(s, { x: xx, y: yy, size, font, color: cor });
  };
  const borda = C('D8D8D8');
  const hG = 19.5 * k * 1.0, cabTxt = LOG_COLS.map((c, i) => { const g = LOG_GRUPOS.find(g => i >= g[1] && i <= g[2]); return quebra(c[0], g[5] === 'arial' ? AB : MB, fs, larg[i] - 2 * pad) });
  const hC = Math.max(33 * k, Math.max(...cabTxt.map(l => l.length)) * lh + 2 * pad);
  let page, y;
  const cabecalho = () => {
    page = pdf.addPage([W, H]); y = H - M;
    let x = M;
    for (const [nome, a, b, forte, , fonte] of LOG_GRUPOS) {
      const w = larg.slice(a, b + 1).reduce((n, v) => n + v, 0), f = fonte === 'arial' ? AB : MB, sz = fsG;
      page.drawRectangle({ x, y: y - hG, width: w, height: hG, color: C(forte), borderColor: borda, borderWidth: 0.4 * k });
      texto(page, nome, f, sz, x, w, y, hG, 1, 0, 'c', rgb(1, 1, 1)); x += w;
    }
    y -= hG; x = M;
    LOG_COLS.forEach((c, i) => {
      const g = LOG_GRUPOS.find(g => i >= g[1] && i <= g[2]), f = g[5] === 'arial' ? AB : MB;
      page.drawRectangle({ x, y: y - hC, width: larg[i], height: hC, color: C(g[4]), borderColor: borda, borderWidth: 0.4 * k });
      cabTxt[i].forEach((t, j) => texto(page, t, f, fs, x, larg[i], y, hC, cabTxt[i].length, j, 'c', C(g[3])));
      x += larg[i];
    });
    y -= hC;
  };
  cabecalho();
  const datas = [...new Set(festas.map(f => f.data))];
  const hMin = 21 * 0.75 * k;
  for (const f of festas) {
    const faixa = datas.indexOf(f.data) % 2 === 1;                       // 2º, 4º… dia selecionado: azulzinho (ISEVEN da planilha)
    const al = limpa(f.alerta), alOk = /^ok$/i.test(al), alSem = /^sem montagem$/i.test(al);
    const trajCalc = f.trajeto != null && desloc[fold(f.bairro)] === f.trajeto;
    const cel = LOG_COLS.map((c, i) => { const font = c[3] || (i === 23 && al && !alOk && !alSem) ? MB : MR; return { font, linhas: quebra(c[6](f), font, fs, larg[i] - 2 * pad) } });
    const h = Math.max(hMin, Math.max(...cel.map(c => c.linhas.length)) * lh + 2 * pad);
    if (y - h < M) cabecalho();
    let x = M;
    LOG_COLS.forEach((c, i) => {
      let fundo = c[5] ? C(c[5]) : (faixa && LOG_FAIXA.has(i) ? C('EDF2F9') : rgb(1, 1, 1)), cor = c[4] ? C(c[4]) : rgb(0, 0, 0);
      if (i === 20 && trajCalc) cor = C('8C8C8C');
      if (i === 23 && al) { if (alOk) { fundo = C('D8EAD3'); cor = C('264F11') } else if (alSem) cor = C('7F7F7F'); else { fundo = C('F4CCCC'); cor = C('990000') } }
      page.drawRectangle({ x, y: y - h, width: larg[i], height: h, color: fundo, borderColor: borda, borderWidth: 0.4 * k });
      cel[i].linhas.forEach((t, j) => texto(page, t, cel[i].font, fs, x, larg[i], y, h, cel[i].linhas.length, j, c[2], cor));
      x += larg[i];
    });
    y -= h;
  }
  pdf.setTitle(limpa(titulo));
  return pdf.save();
}
export const logisticaFileName = (dias) => {
  const D = ['Domingo', 'Segunda', 'Terca', 'Quarta', 'Quinta', 'Sexta', 'Sabado'];
  const f = d => { const [y, m, dd] = d.split('-'); return `${D[new Date(+y, m - 1, +dd).getDay()]} ${dd}-${m}` };
  return `Logistica - ${dias.length === 1 ? f(dias[0]) : f(dias[0]) + ' a ' + f(dias[dias.length - 1])}.pdf`;
};

export const acervoFileName = data => { const [y, m, d] = data.split('-'); const dow = ['Domingo', 'Segunda', 'Terca', 'Quarta', 'Quinta', 'Sexta', 'Sabado'][new Date(+y, m - 1, +d).getDay()]; return `Acervo ${d}-${m} ${dow}.pdf` };

/* ---------------- acervo a partir do que ela cola (ou do print) ---------------- */
const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9+/ ]/g, ' ').replace(/\s+/g, ' ').trim();
const bigr = s => { const t = ' ' + s + ' ', o = new Map(); for (let i = 0; i < t.length - 1; i++) { const b = t.slice(i, i + 2); o.set(b, (o.get(b) || 0) + 1) } return o };
const dice = (a, b) => { if (!a || !b) return 0; const A = bigr(a), B = bigr(b); let x = 0, n = 0; for (const [k, v] of A) { n += v; x += Math.min(v, B.get(k) || 0) } for (const v of B.values()) n += v; return 2 * x / n };
// Catálogo (acervo-catalogo.json) -> mesmo formato que acervoDoDia usa.
export function catalogoParaDados(C, reservas = []) {
  const pos = {}, cat = {}, itens = C.itens || {};
  for (const b of C.brinquedos) { pos[b.cod] = b.pos; cat[`${b.nome} - ${b.cat}`] = b.cat }
  return { kits: C.kits, comp: C.comp, pos, itens, cat, reservas };
}
export function acharBrinquedo(texto, C, prefCat = '') {
  const q = fold(String(texto).replace(/\s-\s(G|M|P|ADD|INT)\s*$/i, ''));
  if (!q || q.length < 3) return null;
  let best = null;
  for (const b of C.brinquedos) {
    const n = fold(b.nome);
    if (/nao usar/.test(n) || n === 'extra') continue;
    let s;
    if (n === q) s = 1;
    else if ((q.startsWith(n + ' ') || n.startsWith(q + ' ')) && Math.min(n.length, q.length) >= 4) s = 0.85;
    else if ((q.includes(n) || n.includes(q)) && Math.min(n.length, q.length) >= 4) s = 0.6 + 0.3 * Math.min(n.length, q.length) / Math.max(n.length, q.length);
    else s = dice(n, q);
    if (prefCat && b.cat === prefCat) s += 0.12;           // estava embaixo de GRANDES / MÉDIO / PEQUENOS
    if (!best || s > best.s) best = { b, s };
  }
  return best && best.s >= 0.55 ? { b: best.b, s: Math.min(1, best.s) } : null;
}
// Texto colado: lista do WhatsApp ("GRANDES 1- Cozinha + geladeira 2- Mesa de carrinhos"), linhas soltas ou separadas por vírgula.
export function lerListaBrinquedos(texto, C) {
  const t = String(texto || '').replace(/\r/g, '')
    .replace(/\b(grandes?|m[eé]dios?|pequenos?|adicionais?|extras?)\b\s*:?/gi, m => `\n§${m.trim().replace(':', '')}§\n`)
    .replace(/(^|\s)\d{1,2}\s*[-–.)]\s*(?=\D)/g, '\n');
  const out = []; let sec = '';
  for (const raw of t.split(/\n|;|,(?!\d)/)) {
    const hdr = raw.match(/§(.+)§/);
    if (hdr) { const h = fold(hdr[1]); sec = h.startsWith('gran') ? 'G' : h.startsWith('med') ? 'M' : h.startsWith('peq') ? 'P' : 'ADD'; continue }
    const p = raw.replace(/^[\s•*\-–✅✔️☑️🔹▪️]+/u, '').replace(/^\d+\s*x\s*/i, '').trim();
    if (p.length < 3 || /^le brinquet$/i.test(p)) continue;
    const m = acharBrinquedo(p, C, sec);
    out.push({ texto: p, brinquedo: m ? m.b : null, certeza: m ? Math.round(m.s * 100) : 0 });
  }
  return out;
}
// Linhas copiadas da aba Reservas (Data, OS, Cliente, Kit, Brinquedo, ...): várias clientes e datas de uma vez.
export function lerReservasColadas(texto, C) {
  const out = [];
  String(texto || '').replace(/\r/g, '').split('\n').forEach((ln, i) => {
    const c = ln.split('\t'); if (c.length < 5) return;
    const m = String(c[0]).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (!m || !c[2] || !c[4]) return;
    const y = m[3].length === 2 ? '20' + m[3] : m[3], data = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    const hit = acharBrinquedo(c[4], C);
    out.push({ i, data, cliente: c[2].trim(), kit: (c[3] || '').trim(), brinquedo: hit ? `${hit.b.nome} - ${hit.b.cat}` : c[4].trim(), cod: hit ? hit.b.cod : '' });
  });
  return out;
}
export function reservaManual({ cliente, data, kit, brinquedos }) {
  return brinquedos.map((b, i) => ({ i, data, cliente, kit: kit || '', brinquedo: `${b.nome} - ${b.cat}`, cod: b.cod }));
}

/* ---------------- ler o print com IA (Gemini, chave fica só no aparelho) ---------------- */
export async function lerPrintAcervo(file, key, C, viaServidor) {
  const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(file) });
  const nomes = C.brinquedos.filter(b => !/NAO USAR/i.test(b.nome)).map(b => `${b.nome} (${b.cat})`).join('; ');
  const prompt = `Esta imagem é um print com a escolha de brinquedos de uma festa infantil (pode ser conversa de WhatsApp, planilha ou lista).
Extraia: o nome da cliente (mãe), a data da festa (dd/mm/aaaa), o kit (Oui, Merci, Jolie ou vazio) e a lista de brinquedos escolhidos, um por item, como escrito.
Quando um brinquedo for claramente um destes do catálogo, use o nome do catálogo: ${nomes}.
Não invente nada que não esteja na imagem. Responda só JSON: {"cliente":"","data":"","kit":"","brinquedos":[""]}`;
  const parse = txt => { const o = JSON.parse(String(txt || '{}').replace(/^```json|```$/g, '').trim()); return { cliente: String(o.cliente || '').trim(), data: String(o.data || '').trim(), kit: String(o.kit || '').trim(), brinquedos: (o.brinquedos || []).map(String) } };
  // 1º: pelo servidor da Porta (chave guardada no Neon). Só usa a chave do aparelho se o servidor não tiver chave.
  if (viaServidor) {
    try { const j = await viaServidor('ia', { image: b64, mime: file.type || 'image/png', prompt }); return parse(j.text) }
    catch (e) { if (!(key && (e.status === 503 || e.status === 404))) throw e }
  }
  if (!key) throw new Error('falta a chave da IA');
  let last;
  for (const model of ['gemini-3.5-flash', 'gemini-4-hydrogen', 'gemini-flash-latest', 'gemini-2.5-flash']) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: file.type || 'image/png', data: b64 } }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      const txt = j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '{}';
      const o = JSON.parse(txt.replace(/^```json|```$/g, '').trim());
      return { cliente: String(o.cliente || '').trim(), data: String(o.data || '').trim(), kit: String(o.kit || '').trim(), brinquedos: (o.brinquedos || []).map(String) };
    }
    last = j.error?.message || ('erro ' + r.status);
    if (r.status === 401 || r.status === 403 || (r.status === 400 && /api key/i.test(last))) break;   // chave errada: não adianta tentar outro modelo
  }
  throw new Error(last || 'não consegui ler o print');
}

/* ---------------- pré-festa: 3 mensagens por festa (texto do modelo da Maria) ---------------- */
export function artigoDe(nome) {
  const ns = String(nome || '').split(/\s+e\s+|,\s*/).map(s => s.trim().split(/\s+/)[0]).filter(w => w && !/^\d/.test(w));   // só o primeiro nome de cada criança
  const um = n => { const p = n.split(/\s+/)[0] || n; return (/a$/i.test(p) && !/^(luca|joshua|noah|nikita|elia)$/i.test(p) ? 'da ' : 'do ') + n };
  return ns.length ? ns.map(um).join(' e ') : 'do(a) aniversariante';
}
export function preFesta({ mae, crianca, inicio, fim }) {
  const nomeMae = String(mae || '').trim().split(/\s+/)[0] || '';
  const h = s => { const m = String(s || '').match(/(\d{1,2})(?::(\d{2}))?/); return m ? `${m[1].padStart(2, '0')}:${m[2] || '00'}` : '' };
  return [
    { titulo: 'Mensagem 1 · Montagem', texto: `Bom dia${nomeMae ? ', ' + nomeMae : ''}!\nEstá chegando o dia da festa ${artigoDe(crianca)}, estamos animadas! 🥳 Vou te pedir algumas informações para organizarmos os detalhes da montagem:\n✨ A partir de qual horário o motorista pode chegar para deixar os brinquedos?\n📸 Você possui alguma foto do local escolhido para montarmos?\n🌧️ Caso a festa seja a céu aberto, em caso de chuva, podemos remanejar a brinquedoteca para qual ambiente coberto?\n🌾A montagem será feita em local com grama ou terra?\n☎️ Caso seja necessário, quem devemos procurar ao chegar no local: nome e telefone da pessoa, apartamento e bloco?\n💟 Foi contratado serviço de decoração? Se sim, qual empresa foi contratada?` },
    { titulo: 'Mensagem 2 · Horário', texto: `⏰ Confirme o horário de início e fim da festa de acordo com o convite:\nInício às ${h(inicio) || '__:__'}\nFim às ${h(fim) || '__:__'}` },
    { titulo: 'Mensagem 3 · Outras informações', texto: `—> Outras informações:\n🧼 O lugar escolhido precisa estar seco e limpo para que possamos montar nossa estrutura!\n⚠️ O motorista chegará primeiro com os brinquedos, pedimos a gentileza de deixá-los embalados até que a equipe finalize a montagem.\n🚺 A monitora estará com vocês durante todo o evento e às ${h(fim) || '__:__'} iniciará a desmontagem da brinquedoteca.` },
  ];
}

/* ---------------- pós-festa: questionários da equipe (texto do modelo da Maria) ---------------- */
export const POS_FESTA = {
  monitoria: `LE BRINQUET | MONITORIA | *PÓS FESTA*\n1. A higienização no início da festa foi feita?\n2. Como foi a festa? Aconteceu algum problema? Fale em linhas gerais ou através de áudio.\n3. Nosso espaço ficou cheio?\n4. Teve alguma outra atração que não seja da Le Brinquet? Musicalização, pula pula?\n5. Algum problema com os brinquedos?\n6. Algum brinquedo representou risco ou precisou ser retirado do espaço?\n7. O tatame foi higienizado após o uso?\n8. Alguma outra consideração?\nObrigada por mais uma festa conosco! 🥳`,
  atelie: `LE BRINQUET | ATELIÊ | *PÓS FESTA*\n1. Como foi a festa? Fale em linhas gerais ou através de áudio\n2. As atividades propostas foram executadas?\n3. As crianças gostaram?\n4. Sobrou material? Qual?\n5. Foi feita higienização após?\n6. O material acabou cedo?\nObrigada por mais uma festa conosco! 🥳`,
  inflavel: `LE BRINQUET | INFLÁVEL| *PÓS FESTA*\n1. Como foi a festa? Fale em linhas gerais ou através de áudio\n2. Todas as crianças conseguiram brincar de forma segura e organizada?\n3. O inflável está mantendo a pressão de ar constante?\n4. O inflável foi limpo antes de ser desligado?\n5. Houve algum problema com o inflável?\nObrigada por mais uma festa conosco! 🥳🥳`,
};
export function posFestaPara(festa) {   // qual questionário cada festa pede, pelo kit e serviços
  const s = fold(`${festa.kit || ''} ${festa.servicos || ''}`), out = [];
  if (!/sem kit/.test(s) || /recrea/.test(s)) out.push('monitoria');
  if (/ateli|oficina|mesa kids/.test(s)) out.push('atelie');
  if (/pula|inflav|castelo|splash|bubble|arco/.test(s)) out.push('inflavel');
  return out.length ? out : ['monitoria'];
}

/* ---------------- logística: ler a planilha, sugerir motorista e montar a mensagem do grupo ---------------- */
const tHM = v => { if (typeof v === 'number') { const m = Math.round((v % 1) * 1440); return m } const x = String(v ?? '').match(/(\d{1,2}):(\d{2})/); return x ? +x[1] * 60 + +x[2] : null };
const fHM = m => m == null ? '—' : `${String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(((m % 60) + 60) % 60).padStart(2, '0')}`;
export const FROTA_PADRAO = [
  { nome: 'Paula', classe: 'passeio' }, { nome: 'Carlos', classe: 'passeio' }, { nome: 'Eduardo', classe: 'passeio' }, { nome: 'Fábio', classe: 'passeio' },
  { nome: 'Eduarda', classe: 'medio' }, { nome: 'Hailon', classe: 'medio' }, { nome: 'Nelson', classe: 'medio' }, { nome: 'Flaviano', classe: 'medio' }, { nome: 'Ricardo', classe: 'medio' },
  { nome: 'Tacilene', classe: 'grande' }, { nome: 'José', classe: 'grande' },
];
export async function readLogisticaXlsx(bytes, { JSZip }) {
  return parseLogistica(await readSheets(bytes, JSZip, ['Logística', 'Tabelas']));
}
// S = { 'Logística': linhas, 'Tabelas': linhas } — vem do Excel enviado ou direto do Google Sheets (valores já calculados)
export function parseLogistica(S) {
  if (!S['Logística']) throw new Error('a planilha não tem a aba "Logística"');
  // Aba "Tabelas": kits (A:B), itens extras com palavras-chave (A:C, a partir de "Itens extras"), bairros (D:E) e parâmetros (J:K)
  const desloc = {}, kits = {}, extras = [], par = {};
  let modoExtra = false;
  for (const r of (S['Tabelas'] || []).slice(1)) {
    if (/itens extras/i.test(String(r[0] || ''))) modoExtra = true;
    else if (!modoExtra && r[0] && r[1] != null) kits[fold(r[0])] = tHM(r[1]);
    else if (modoExtra && r[2] && r[1] != null) extras.push([String(r[2]).toLowerCase(), tHM(r[1])]);
    if (r[3] && r[4] != null && desloc[fold(r[3])] == null) desloc[fold(r[3])] = tHM(r[4]);
    if (r[9] && r[10] != null) par[fold(r[9])] = tHM(r[10]);
  }
  const P = (kw, def) => { const k = Object.keys(par).find(x => x.includes(kw)); return k != null && par[k] != null ? par[k] : def };
  const regras = { pronta: P('pronta', 30), carreg: P('carregamento', 30), busca: P('busca', 30), limite: P('limite', 150), gordura: P('gordura', 30), kits, extras };
  const cab = (S['Logística'][1] || []).map(x => fold(x)), iValor = cab.findIndex(x => /^valor/.test(x));
  const festas = [];
  for (const r of S['Logística'].slice(2)) {
    const data = xlDate(r[0]); if (!data || !r[3]) continue;
    const txt = i => String(r[i] ?? '').trim();
    festas.push({ data, inicio: tHM(r[1]), fim: tHM(r[2]), festa: txt(3), endereco: txt(4), bairro: txt(5), kit: txt(6), servicos: txt(7),
      procurar: txt(8), liberacao: tHM(r[9]), liberacaoTxt: txt(9), monitoras: txt(10), recreadores: txt(11), montagem: txt(12), motoIda: txt(13), motoVolta: txt(14),
      tempoMont: tHM(r[15]), pronta: tHM(r[16]), montIni: tHM(r[17]), montFim: tHM(r[18]), deposito: tHM(r[19]), trajeto: tHM(r[20]), chegada: tHM(r[21]), busca: tHM(r[22]),
      alerta: txt(23), obs: txt(24), valor: iValor >= 0 ? txt(iValor) : '' });
  }
  return { festas, desloc, regras };
}
// Regras da aba "Tabelas" (as mesmas fórmulas da planilha): devolve o que a fórmula calcularia para a linha
export function regraLogistica(f, R, desloc = {}) {
  const serv = String(f.servicos || '').toLowerCase();
  const base = (R.kits[fold(f.kit)] || 0) + R.extras.reduce((n, [pat, t]) => { try { return n + (new RegExp(pat).test(serv) ? t : 0) } catch { return n } }, 0);
  const tempo = base ? base + R.gordura : 0;
  if (!tempo || f.inicio == null) return { tempo };
  const qtd = f.montagem ? f.montagem.replace(/\s+e\s+/gi, ',').split(',').filter(x => x.trim()).length : 0;
  const dur = Math.ceil(tempo / (qtd || 1) / 5) * 5, pronta = f.inicio - R.pronta, montIni = pronta - dur;
  const traj = f.trajeto ?? desloc[fold(f.bairro)] ?? null;
  return { tempo, pronta, montIni, montFim: montIni + dur, deposito: traj != null ? montIni - R.carreg - traj : null, chegada: traj != null ? montIni : null,
    busca: f.fim != null ? f.fim + R.busca : null, precisa: Math.ceil(tempo / R.limite), qtd };
}
// Classe de carro: Jolie, inflável, casinha grande ou bubble → grande; Merci → médio; Oui → passeio. Sem kit → sem frete (recreação vai de Uber).
export function classeCarro(f) {
  const s = fold(`${f.kit} ${f.servicos}`);
  if (/sem kit/.test(s) && !/splash|castelo|pula|inflav|bubble|piscina/.test(s)) return null;
  if (/jolie|splash|castelo grande|arco|bubble|grand maison|casinha grande|piscina grande/.test(s)) return 'grande';
  if (/merci|pula|piscina/.test(s)) return 'medio';
  return 'passeio';
}
const RANK = { passeio: 0, medio: 1, grande: 2 };
// Só confere o que a Maria preencheu: nada é sugerido nem preenchido. Cada festa volta com o que está faltando ou inconsistente.
// Só confere: o alerta oficial é o da coluna "Alerta" da planilha (as fórmulas da Maria). O Porta soma só o choque de horário do mesmo motorista
// e avisa (sem contar como pendência) quando um horário da planilha está diferente do que a regra calcularia, sinal de ajuste à mão.
export function conferirLogistica(L) {
  const dias = {};
  for (const f of L.festas) (dias[f.data] ??= []).push(f);
  const out = [];
  for (const [data, fs] of Object.entries(dias).sort()) {
    const agenda = {};
    const linhas = [...fs].sort((a, b) => (a.montIni ?? a.chegada ?? 9999) - (b.montIni ?? b.chegada ?? 9999)).map(f => {
      const classe = (f.tempoMont ?? 0) > 0 || (f.tempoMont == null && classeCarro(f)) ? (classeCarro(f) || 'passeio') : null;
      const t = f.trajeto ?? L.desloc?.[fold(f.bairro)] ?? null, alertas = [], avisos = [];
      const saida = f.deposito ?? (f.chegada != null && t != null ? f.chegada - t : null);
      if (f.alerta && !/^(ok|sem montagem)$/i.test(f.alerta)) alertas.push(f.alerta);
      if (!f.alerta && classe) {                              // planilha antiga, sem a coluna Alerta
        if (!f.motoIda) alertas.push('Falta motorista');
        if (!f.montagem) alertas.push('Falta monitora da montagem');
        if (f.liberacao == null) alertas.push('Falta liberação da mãe');
      }
      if (L.regras && classe) {
        const r = regraLogistica(f, L.regras, L.desloc);
        const cmp = [['tempo de montagem', f.tempoMont, r.tempo], ['início da montagem', f.montIni, r.montIni], ['motorista no depósito', f.deposito, r.deposito], ['chegada na festa', f.chegada, r.chegada], ['busca', f.busca, r.busca]];
        for (const [nome, v, e] of cmp) if (v != null && e != null && v !== e) avisos.push(`${nome} ${fHM(v)} (regra: ${fHM(e)})`);
      }
      for (const [n, ini, fim] of [[f.motoIda, saida, f.chegada], [f.motoVolta, f.busca, f.busca != null && t != null ? f.busca + t : null]]) {
        const nome = fold(n).replace(/\s*\d+[a-z]?$/, '').split(/\s+/)[0], viagem = (fold(n).match(/(\d+)[a-z]?$/) || [])[1] || '';
        if (!nome || ini == null || /uber|lalamove|a definir/.test(fold(n))) continue;
        const a = ini, b = fim ?? ini + 60;
        const choque = (agenda[nome] || []).find(([x, y, , v]) => a < y && x < b && !(viagem && v === viagem));
        if (choque) alertas.push(`${n.trim()} também está em ${choque[2]} no mesmo horário`);
        (agenda[nome] ??= []).push([a, b, f.festa.split(/\s+[—–-]\s+/)[0], viagem]);
      }
      return { ...f, classe, t, saida, ida: f.motoIda, volta: f.motoVolta, alertas, avisos };
    });
    out.push({ data, linhas });
  }
  return out;
}
export function mensagemLogistica(dia) {
  const [y, m, d] = dia.data.split('-'), dow = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][new Date(+y, m - 1, +d).getDay()];
  const L = [`🚚 *LOGÍSTICA · ${dow} ${d}/${m}*`, ''];
  for (const f of dia.linhas) {
    L.push(`*${f.festa}*`, `📍 ${f.endereco || f.bairro}${f.bairro && f.endereco && !f.endereco.includes(f.bairro) ? ' · ' + f.bairro : ''}`, `🎈 ${f.kit}${f.servicos ? ' + ' + f.servicos : ''} · festa ${fHM(f.inicio)}–${fHM(f.fim)}`);
    if (f.classe) L.push(`🔑 Liberação da mãe: ${f.liberacao != null ? fHM(f.liberacao) : 'A CONFIRMAR'}`);
    if (f.classe) L.push(`🚐 Ida: ${f.ida || 'A DEFINIR'} · depósito ${fHM(f.saida)} · chega ${fHM(f.chegada)}`, ...(f.montIni != null ? [`🧩 Montagem ${fHM(f.montIni)}–${fHM(f.montFim)} · pronta ${fHM(f.pronta)}`] : []), `🔙 Busca: ${f.volta || 'A DEFINIR'} · ${fHM(f.busca)}`);
    else L.push('🚐 Sem frete');
    if (f.montagem || f.monitoras) L.push(`👩 Montagem: ${f.montagem || '—'} · Monitoras: ${f.monitoras || '—'}${f.recreadores ? ' · Recreação: ' + f.recreadores : ''}`);
    if (f.procurar) L.push(`☎️ Procurar: ${f.procurar}`);
    L.push('');
  }
  return L.join('\n').trim();
}
export { fHM };
