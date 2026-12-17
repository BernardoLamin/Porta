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
