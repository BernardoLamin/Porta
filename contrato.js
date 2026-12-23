// Porta — contrato no arquivo oficial da Le Brinquet.
// O fundo, as cláusulas e as páginas são os do próprio PDF oficial, guardado na sala (nunca no repositório).
// Aqui só se tira o que era da festa antiga e se escreve o da nova, na mesma fonte (Montserrat) e nas mesmas posições.

/* ---------------- números e datas por extenso ---------------- */
const UN = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CE = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
const ate999 = (n) => n < 20 ? UN[n] : n < 100 ? DZ[Math.floor(n / 10)] + (n % 10 ? ' e ' + UN[n % 10] : '') : n === 100 ? 'cem' : CE[Math.floor(n / 100)] + (n % 100 ? ' e ' + ate999(n % 100) : '');
export const inteiro = (n) => {
  if (n < 1000) return ate999(n);
  const mi = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), r = n % 1000, p = [];
  if (mi) p.push(mi === 1 ? 'um milhão' : ate999(mi) + ' milhões'); if (mil) p.push(mil === 1 ? 'mil' : ate999(mil) + ' mil');
  return p.join(' e ') + (r ? (r < 100 || r % 100 === 0 ? ' e ' : ' ') + ate999(r) : '');
};
export const extenso = (v) => {
  const c = Math.round(Number(v) * 100), re = Math.floor(c / 100), ce = c % 100;
  return [re ? inteiro(re) + (re === 1 ? ' real' : re % 1e6 === 0 ? ' de reais' : ' reais') : '', ce ? inteiro(ce) + (ce === 1 ? ' centavo' : ' centavos') : ''].filter(Boolean).join(' e ') || 'zero reais';
};
export const brl = (v) => { const n = Math.round(Number(v) * 100) / 100; return 'R$ ' + n.toLocaleString('pt-BR', Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }) };
const valor = (v) => `${brl(v)} (${extenso(v)})`;
const DSEM = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const dmy = (iso) => { const [y, m, d] = String(iso || '').slice(0, 10).split('-'); return d ? `${d}/${m}/${y}` : '' };
const diaSemana = (iso) => { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return DSEM[new Date(y, m - 1, d).getDay()] };
const hhmm = (t) => String(t || '').slice(0, 5);
const horas = (a, b) => { const m = (s) => { const [h, mi] = hhmm(s).split(':').map(Number); return h * 60 + (mi || 0) }; let d = m(b) - m(a); if (d <= 0) d += 1440; return d / 60 };
const hx = (h) => `${inteiro(h).replace(/^um$/, 'uma').replace(/^dois$/, 'duas')}`, plural = (n) => n === 1 ? 'hora' : 'horas';
const horasTxt = (h) => { const i = Math.floor(h), m = Math.round((h - i) * 60); return !m ? `${i} (${hx(i)}) ${plural(i)}` : `${i}h${String(m).padStart(2, '0')} (${hx(i)} ${plural(i)} e ${inteiro(m)} minutos)` };
export const cpfFmt = (s) => { const d = String(s || '').replace(/\D/g, ''); return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : String(s || '').trim() };
export const telFmt = (s) => { let d = String(s || '').replace(/\D/g, ''); if (d.length > 11 && d.startsWith('55')) d = d.slice(2); return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : String(s || '').trim() };

/* ---------------- valores e frases da remuneração ---------------- */
const vazio = (t) => !String(t || '').trim() || /^(n\/?a|n[aã]o|nenhum[a]?|sem|-|—)\.?$/i.test(String(t).trim());
const semKit = (k) => vazio(k) || /^sem kit$/i.test(String(k).trim());
const FEM = /^(mesa|recrea|musicaliza|piscina|casinha|hora|monitor|decora|pintura|oficina|m[aá]quina|cama|tenda|boate|cabine)/i;
const adicionalDe = (t) => { const s = String(t).trim(); return /[,+;]|\s+e\s+/.test(s) ? `aos serviços adicionais (${s})` : `ao adicional ${FEM.test(s) ? 'da' : 'do'} ${s}` };
export function total(c) {
  return Math.round(((Number(c.valor_kit || 0) + Number(c.valor_adicional || 0)) * (1 - Number(c.desconto || 0) / 100) + Number(c.frete || 0)) * 100) / 100;
}
export function textos(c) {
  const temKit = Number(c.valor_kit || 0) > 0, temAd = Number(c.valor_adicional || 0) > 0 && !vazio(c.adicional), so = semKit(c.kit) && /recrea/i.test(c.adicional || '');
  const objeto = `O presente Contrato tem como objeto a contratação do serviço de ${c.servico || (so ? 'recreação' : 'aluguel de brinquedos e tatames EVA, montagem, desmontagem e monitoria')}, com duração de ${horasTxt(horas(c.inicio, c.termino))}. O serviço será realizado:`;
  const partes = [];
  if (temKit || !temAd) partes.push(`${valor(c.valor_kit || 0)}, referentes ao kit escolhido`);
  if (temAd) partes.push(`${valor(c.valor_adicional)}, referentes ${adicionalDe(c.adicional)}`);
  if (Number(c.frete || 0) > 0) partes.push(`${valor(c.frete)}, referentes ao serviço de frete`);
  let rem = partes.join('; ') + '.';
  if (Number(c.desconto || 0) > 0) rem += ` Sobre ${temKit && temAd ? `os valores referentes ao kit escolhido e ${adicionalDe(c.adicional)}` : `o valor referente ${temKit ? 'ao kit escolhido' : adicionalDe(c.adicional)}`} será concedido um desconto de ${String(c.desconto).replace('.', ',')}%${Number.isInteger(Number(c.desconto)) ? ` (${inteiro(Number(c.desconto))} por cento)` : ''}.`;
  rem += ' O pagamento deverá ser realizado antes da data da festa, da seguinte forma:';
  const t = total(c), sinal = c.dividir ? Math.min(Number(c.sinal || 0), t) : t, resto = Math.round((t - sinal) * 100) / 100, pags = [];
  if (sinal > 0) pags.push(`${valor(sinal)} no ato da assinatura do contrato para reserva da data;`);
  if (resto > 0) pags.push(`${valor(resto)} até ${dmy(c.vencimento_saldo) || String(c.vencimento_saldo || '').trim() || 'a data da festa'}.`);
  return { objeto, rem, pags, total: t, sinal, resto };
}

/* ---------------- o arquivo oficial, sem os dados da festa antiga ---------------- */
// Zonas de cada página onde ficam os dados que mudam: [x0, y0, x1, y1] em pontos, y de cima para baixo na linha de base
const ZONAS = {
  0: [[60, 158, 545, 219], [60, 390, 545, 423], [60, 440, 545, 476], [60, 621, 545, 680], [179.5, 533, 545, 541], [170, 546, 545, 554], [167, 559, 545, 567], [193.8, 572, 545, 580], [138, 585, 545, 593], [165.5, 599, 545, 607]],
  1: [[60, 163, 545, 258]],
  3: [[60, 540, 545, 548], [150, 619, 450, 627]],
};
const mult = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
const VERDE_PDF = /^\.851\d* \.9176\d* \.8275\d* RG/;
export function limpaConteudo(txt, zonas, H = 842) {
  const dentro = (x, y) => zonas.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
  const nums = (s) => s.trim().split(/\s+/).map(Number), out = []; let ctm = [1, 0, 0, 1, 0, 0], pilha = [], tm = null, bloco = null, verde = false, ret = null, tirados = 0;
  for (const l of txt.split('\n')) {
    let m;
    if (bloco) {   // dentro de BT ... ET: decide letra por letra, pela posição
      if ((m = l.match(/^([-\d. ]+) Tm$/))) { tm = nums(m[1]); bloco.push([l, 0]); continue }
      if ((m = l.match(/^([-\d.]+) ([-\d.]+) Td (<[0-9A-Fa-f]+> Tj)$/))) {
        tm = mult([1, 0, 0, 1, +m[1], +m[2]], tm); const p = mult(tm, ctm), fora = dentro(p[4], H - p[5]); if (fora) tirados++;
        bloco.push([fora ? `${m[1]} ${m[2]} Td` : l, fora ? 2 : 1]); continue;
      }
      if (/Tj|TJ|'|"$/.test(l) && !/BDC|gs$/.test(l)) throw new Error('modelo do contrato com formato inesperado');
      bloco.push([l, 0]);
      if (l === 'ET') { const letras = bloco.filter((x) => x[1]); if (!letras.length || letras.some((x) => x[1] === 1)) out.push(...bloco.map((x) => x[0])); else out.push(...bloco.map((x) => x[0]).filter((x) => / (rg|RG|gs)$/.test(x))); bloco = null }
      continue;
    }
    if (l === 'BT') { bloco = [[l, 0]]; tm = [1, 0, 0, 1, 0, 0]; continue }
    if (l === 'q') { pilha.push([ctm, verde]) } else if (l === 'Q') { [ctm, verde] = pilha.pop() || [ctm, verde] }
    else if ((m = l.match(/^([-\d. ]+) cm$/))) ctm = mult(nums(m[1]), ctm);
    else if (/ RG .* rg$/.test(l)) verde = VERDE_PDF.test(l);
    else if ((m = l.match(/^([-\d. ]+) re$/))) ret = nums(m[1]);
    else if (l === 'f' && verde && ret) { const p = mult([1, 0, 0, 1, ret[0], ret[1] + ret[3] / 2], ctm); if (dentro(Math.max(p[4], 61), H - p[5] + 3)) { out.push('n'); tirados++; ret = null; continue } }   // tarja verde atrás dos dados
    out.push(l);
  }
  return { txt: out.join('\n'), tirados };
}
// esperado: quantas letras e tarjas saem de cada página do arquivo oficial (0 se o arquivo já vier limpo); qualquer diferença interrompe
export const ESPERADO = { 0: 806, 1: 556, 3: 51 };
export async function abreModelo(bytes, L, esperado = ESPERADO) {
  const { PDFDocument, decodePDFRawStream, PDFArray } = L.PDFLib, pdf = await PDFDocument.load(bytes), pgs = pdf.getPages();
  if (pgs.length !== 4) throw new Error('o arquivo do modelo não tem as 4 páginas do contrato oficial');
  const tirados = {};
  for (const [p, zonas] of Object.entries(ZONAS)) {
    const node = pgs[p].node, c = node.Contents(), refs = c instanceof PDFArray ? c.asArray() : [node.get(L.PDFLib.PDFName.of('Contents'))]; let n = 0;
    for (const r of refs) {
      const cru = decodePDFRawStream(pdf.context.lookup(r)).decode(); let s = ''; for (let i = 0; i < cru.length; i += 8192) s += String.fromCharCode(...cru.subarray(i, i + 8192));
      const x = limpaConteudo(s, zonas); n += x.tirados; if (x.tirados) pdf.context.assign(r, pdf.context.flateStream(Uint8Array.from(x.txt, (ch) => ch.charCodeAt(0))));
    }
    tirados[p] = n;
  }
  const limpo = Object.values(tirados).every((n) => !n), certo = Object.entries(esperado).every(([p, n]) => tirados[p] === n);
  if (!limpo && !certo) throw new Error('o modelo do contrato mudou e precisa ser conferido antes de usar');   // nunca deixa dado de outra festa no contrato
  return { pdf, tirados };
}

/* ---------------- escreve os dados da festa ---------------- */
// c = dados; arq = { modelo: bytes, fonte: async (nome) => bytes }; L = { PDFLib, fontkit }
export async function gerar(c, arq, L) {
  const { rgb } = L.PDFLib, { pdf } = await abreModelo(arq.modelo, L);
  pdf.registerFontkit(L.fontkit);
  const F = {}; for (const [k, n] of [['r', 'Montserrat-Regular'], ['b', 'Montserrat-Bold'], ['m', 'Montserrat-Medium']]) F[k] = await pdf.embedFont(await arq.fonte(n), { subset: true });
  const H = 842, PRETO = rgb(0, 0, 0), CINZA = rgb(0x43 / 255, 0x43 / 255, 0x43 / 255), VERDE = rgb(0.851, 0.9176, 0.8275), X = 63.78, DIR = 538.5, pg = pdf.getPages();
  // caracteres que a fonte não tem (emoji etc.) saem do texto em vez de virar quadradinho
  const sabe = new Set(F.r.getCharacterSet()), tx = (t) => [...String(t ?? '').normalize('NFC').replace(/[\t\r\n]+/g, ' ')].filter((ch) => sabe.has(ch.codePointAt(0))).join('');
  const w = (t, f = 'r', s = 10) => F[f].widthOfTextAtSize(t, s);
  const poe = (p, x, y, t, f = 'r', cor = PRETO, s = 10) => t && pg[p].drawText(t, { x, y: H - y, size: s, font: F[f], color: cor });
  const verde = (p, y, t, f = 'r', s = 10) => pg[p].drawRectangle({ x: X, y: H - (y - 9.68) - 12.19, width: w(t.trimEnd(), f, s) + 1, height: 12.19, color: VERDE });
  const quebra = (t, max, f = 'r', s = 10) => { const ls = []; let a = ''; for (const p of t.split(' ')) { if (a && w(a + ' ' + p, f, s) > max) { ls.push(a); a = p } else a = a ? a + ' ' + p : p } if (a) ls.push(a); return ls };
  const justo = (p, y, t) => { const ps = t.split(' ').filter(Boolean); if (ps.length < 2) return poe(p, X, y, t); const esp = (DIR - X - ps.reduce((s, q) => s + w(q), 0)) / (ps.length - 1); let x = X; for (const q of ps) { poe(p, x, y, q); x += w(q) + esp } };
  // cabe em n linhas? senão diminui a letra (até 8); o que ainda sobrar fica na última linha
  const cabe = (t, max, n, f = 'r', menor = 8) => { for (let s = 10; s >= menor; s -= .25) { const ls = quebra(t, max, f, s); if (ls.length <= n && ls.every((l) => w(l, f, s) <= max + .5)) return { ls, s } } const ls = quebra(t, max, f, menor); return { ls: [...ls.slice(0, n - 1), ls.slice(n - 1).join(' ')], s: menor } };
  const T = textos(c);

  // página 1: contratante (o endereço pode ocupar duas linhas)
  let y = 163.63; const linhas = [tx(c.nome), tx(c.profissao), c.cpf ? `CPF: ${tx(cpfFmt(c.cpf))}` : '', c.endereco_contratante ? `Endereço:  ${tx(c.endereco_contratante)}` : '', c.telefone ? `Telefone: ${tx(telFmt(c.telefone))}` : ''].filter(Boolean);
  for (const l of linhas) { const { ls, s } = cabe(l, DIR - X, /^Endereço/.test(l) ? 2 : 1); for (const q of ls) { poe(0, X, y, q, 'r', PRETO, s); y += 13.19 } }
  // objeto (justificado) e dia / endereço / horário com a tarja verde
  const ob = quebra(tx(T.objeto), DIR - X); ob.forEach((l, i) => i < ob.length - 1 ? justo(0, 395.51 + i * 12.19, l) : poe(0, X, 395.51 + i * 12.19, l));
  const end = cabe(`Endereço: ${tx(c.endereco_evento)}`, DIR - X, 2, 'b'); y = 446.08;
  for (const [l, s] of [[`Dia ${dmy(c.data)}, ${diaSemana(c.data)}`, 10], ...end.ls.map((q) => [q, end.s]), [`Horário: ${hhmm(c.inicio)} horas às ${hhmm(c.termino)} horas`, 10]]) { verde(0, y, l, 'b', s); poe(0, X, y, l, 'b', CINZA, s); y += 13.19 }
  // itens 1 a 6
  const itens = [[179.89 + w(' '), tx(c.tipo_evento).trim() || 'Aniversário'], [170.37 + w(' '), semKit(c.kit) ? 'N/A' : tx(c.kit)], [167.46, vazio(c.monitoria) || String(c.monitoria) === '0' ? 'N/A' : tx(c.monitoria)], [194.21, vazio(c.adicional) ? 'N/A' : tx(c.adicional)], [138.51, Number(c.frete || 0) > 0 ? `Cobrado à parte, no valor de ${brl(c.frete)}` : 'Incluso']];
  itens.forEach(([x, t], i) => { const { ls, s } = cabe(t, 541 - x, 1, 'r', 6.5); poe(0, x, 537.03 + i * 13.19, ls[0], 'r', PRETO, s) });
  const toys = String(c.brinquedos || '').split(/\n|;/).map((t) => tx(t).trim()).filter(Boolean); y = 602.98;
  if (toys.length < 2) poe(0, 165.94, y, cabe(toys[0] || (semKit(c.kit) ? 'N/A' : 'A definir.'), 541 - 165.94, 1).ls[0]);
  else {   // lista em 3 colunas, embaixo do item 6
    const col = (541 - 99.78) / 3, n = Math.ceil(toys.length / 3), passo = Math.min(13.19, (c.permuta ? 80 : 150) / n);
    toys.forEach((t, i) => { let s = Math.min(10, passo - 1.5); while (w(t, 'r', s) > col - 8 && s > 6.5) s -= .25; poe(0, 99.78 + (i % 3) * col, y + 14.5 + Math.floor(i / 3) * passo, t, 'r', PRETO, s) });
    y += 14.5 + (n - 1) * passo;
  }
  if (c.permuta) {   // cláusula de permuta/parceria, só quando marcada
    y = Math.max(627.36, y + 24); poe(0, X, y, 'É de responsabilidade DO CONTRATANTE:'); y += 24.19;
    const pm = quebra('Permitir a divulgação da marca Le Brinquet junto aos convidados do evento, por meio de cartões promocionais fornecidos pela CONTRATADA, contendo seu número de contato e uma condição especial de desconto para futuros clientes.', DIR - X);
    pm.forEach((l, i) => i < pm.length - 1 ? justo(0, y + i * 12.19, l) : poe(0, X, y + i * 12.19, l));
  }
  // página 2: remuneração e formas de pagamento
  const rem = quebra(tx(T.rem), DIR - X), pag = T.pags.map((p) => quebra('\u00a0' + tx(p), DIR - X)), nl = rem.length + 1 + pag.flat().length, passo = Math.min(12.19, (281 - 168.72) / nl); y = 168.72;
  for (const l of rem) { poe(1, X, y, l); y += passo } y += passo;
  for (const p of pag) for (const l of p) { const t = l.replace(/^\u00a0/, ' '); verde(1, y, t); poe(1, X, y, t); y += passo }
  // página 4: data e assinatura
  poe(3, X, 544.28, `Rio de Janeiro, ${dmy(c.data_contrato)}.`);
  let ass = `(CONTRATANTE - ${tx(c.nome)})`, sa = 10; while (w(ass, 'm', sa) > 235 && sa > 7) sa -= .25; poe(3, 301.19 - w(ass, 'm', sa) / 2, 623.38, ass, 'm', PRETO, sa);

  pdf.setTitle(`Contrato_Le_Brinquet_${c.nome}_${dmy(c.data)}`); pdf.setAuthor('Le Brinquet');
  return { bytes: await pdf.save(), ...T };
}
