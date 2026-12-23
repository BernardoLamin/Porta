// Porta — rotinas: junta contratos + logística e deixa escrita a mensagem de cada tarefa do Trello.
// Nada aqui é enviado sozinho: tudo fica pronto para a Maria conferir, copiar ou abrir no WhatsApp.
// Usado pela página (painel Hoje) e pelo servidor (bom dia, leitura das planilhas). Quem importa passa o docs.js em usa().
let Docs = null;
export const usa = (d) => { Docs = d };

/* ---------------- datas e textos ---------------- */
const dobra = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const so = (s) => dobra(s).replace(/[^a-z0-9]/g, '');
const limpa = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const D = (i) => new Date(i + 'T12:00:00Z'), ISO = (d) => d.toISOString().slice(0, 10);
export const soma = (i, n) => { const d = D(i); d.setUTCDate(d.getUTCDate() + n); return ISO(d) };
export const dow = (i) => D(i).getUTCDay();
export const segundaDe = (i) => soma(i, -((dow(i) + 6) % 7));
export const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DCURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const diaMes = (i) => `${i.slice(8, 10)}/${i.slice(5, 7)}`;
const isoBR = (s) => { const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '' };
const min = (s) => { const m = String(s ?? '').match(/(\d{1,2})(?:[:h](\d{2}))?/); return m ? +m[1] * 60 + +(m[2] || 0) : null };
export const hora = (m) => m == null ? '' : `${Math.floor(m / 60) % 24}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
const hhmm = (m) => m == null ? '' : `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const faixa = (a, b) => a == null ? '' : b == null ? hora(a) : `${hora(a)}–${hora(b)}`;
const p1 = (s) => limpa(s).split(' ')[0] || '';
const capa = (s) => { const t = limpa(s); return t && (t === t.toUpperCase() || t === t.toLowerCase()) ? t.toLowerCase().replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase()).replace(/\s(D[aeo]s?|E)(?=\s)/g, (x) => x.toLowerCase()) : t };
const chama = (s) => { const w = limpa(s).split(' '); return /^(tia|tio|dona|seu)$/i.test(w[0]) && w[1] ? w[0] + ' ' + w[1] : w[0].length === 1 && w[1] ? w[1] : w[0] || '' };   // "Tia Pipoca", "M Duda Rangel" -> Duda
// hash curto (53 bits) só para saber se uma resposta já foi vista
export function digest(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/* ---------------- bairros: região e ponto para a previsão do tempo ---------------- */
export const BAIRROS = Object.entries({
  'Barra da Tijuca': [-23.0004, -43.3659], Barra: [-23.0004, -43.3659], 'Recreio dos Bandeirantes': [-23.018, -43.463], Recreio: [-23.018, -43.463], 'Itanhangá': [-22.984, -43.3], 'Joá': [-23.011, -43.288],
  'Vargem Grande': [-22.985, -43.492], 'Vargem Pequena': [-22.984, -43.457], Camorim: [-22.975, -43.412], 'Jacarepaguá': [-22.923, -43.37], Freguesia: [-22.94, -43.342], Pechincha: [-22.933, -43.353], Taquara: [-22.921, -43.383], Curicica: [-22.953, -43.385], Anil: [-22.953, -43.334],
  'São Conrado': [-22.994, -43.265], Leblon: [-22.984, -43.224], 'Gávea': [-22.979, -43.233], Ipanema: [-22.984, -43.205], Lagoa: [-22.973, -43.208], 'Jardim Botânico': [-22.967, -43.221], 'Humaitá': [-22.955, -43.199], Botafogo: [-22.951, -43.184], Copacabana: [-22.971, -43.186], Leme: [-22.964, -43.171], Urca: [-22.95, -43.165],
  Flamengo: [-22.933, -43.176], Laranjeiras: [-22.935, -43.189], 'Cosme Velho': [-22.941, -43.199], Catete: [-22.926, -43.177], 'Glória': [-22.92, -43.175], 'Santa Teresa': [-22.921, -43.186], Centro: [-22.906, -43.182], Tijuca: [-22.925, -43.233], 'Maracanã': [-22.912, -43.23], 'Vila Isabel': [-22.916, -43.246], 'Grajaú': [-22.923, -43.268], 'Méier': [-22.902, -43.28],
  'Ilha do Governador': [-22.81, -43.21], Madureira: [-22.872, -43.339], Penha: [-22.842, -43.279], Bangu: [-22.877, -43.465], 'Campo Grande': [-22.903, -43.561], Guaratiba: [-23.004, -43.563],
  'Niterói': [-22.905, -43.11], 'Icaraí': [-22.906, -43.108], Itacoatiara: [-22.973, -43.035], Camboinhas: [-22.959, -43.06], 'São Gonçalo': [-22.827, -43.054], 'Maricá': [-22.919, -42.819], 'Duque de Caxias': [-22.786, -43.312], 'Nova Iguaçu': [-22.759, -43.451],
  'Petrópolis': [-22.505, -43.178, 'Serra'], Itaipava: [-22.382, -43.133, 'Serra'], Araras: [-22.429, -43.251, 'Serra'], 'Teresópolis': [-22.412, -42.966, 'Serra'], 'Nova Friburgo': [-22.282, -42.531, 'Serra'], 'Miguel Pereira': [-22.454, -43.469, 'Serra'],
  'Búzios': [-22.747, -41.882], 'Cabo Frio': [-22.879, -42.019], 'Angra dos Reis': [-23.007, -44.318], Mangaratiba: [-22.96, -44.04], 'São Paulo': [-23.5505, -46.6333, 'SP'],
}).map(([nome, [lat, lon, regiao]]) => ({ nome, chave: dobra(nome), lat, lon, regiao: regiao || 'Rio' })).sort((a, b) => b.chave.length - a.chave.length);
const NO = /^(leblon|flamengo|recreio( dos bandeirantes)?|itanhanga|jardim botanico|humaita|grajau|meier|maracana|leme|catete|centro|cosme velho|joa|anil|pechincha|camorim)$/, NA = /^(barra( da tijuca)?|tijuca|gavea|lagoa|urca|freguesia|taquara|gloria|ilha do governador|penha)$/;
export const emBairro = (b) => { const k = dobra(b); return !k ? 'em local a confirmar' : (NO.test(k) ? 'no ' : NA.test(k) ? 'na ' : 'em ') + b };
const fmtTel = (t) => { const d = String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : String(t || '') };
export function bairroDe(bairro, endereco) {
  for (const t of [bairro, endereco]) {
    const x = ' ' + dobra(t).replace(/[^a-z0-9]+/g, ' ') + ' '; if (!x.trim()) continue;
    if (/ sp /.test(x) && !/ rj /.test(x)) return BAIRROS.find((b) => b.regiao === 'SP');
    // o bairro costuma vir no fim do endereço: vale o que aparece mais à direita (evita "Rua Barão de Ipanema, Copacabana")
    let melhor = null;
    for (const b of BAIRROS) { if (b.regiao === 'SP' && / rj /.test(x)) continue; const c = ' ' + b.chave.replace(/[^a-z0-9]+/g, ' ') + ' ', i = x.lastIndexOf(c); if (i >= 0 && (!melhor || i + c.length > melhor.i)) melhor = { i: i + c.length, b } }
    if (melhor) return melhor.b;
  }
  return null;
}

/* ---------------- respostas dos formulários: o que é novo, sem perder nem repetir ---------------- */
// Cada resposta tem duas marcas: a (carimbo) e b (pessoa + data da festa). Só é nova quando nenhuma das duas foi vista;
// se a pessoa responde de novo para a mesma festa, entra com a lista do que mudou.
export function marcas(cab, linha, tipo) {
  const pairs = cab.map((h, i) => [limpa(h), limpa(linha[i])]), carimbo = limpa(linha[0]);
  if (tipo === 'recreacao') {
    const nome = (pairs.find(([h]) => /seu nome/i.test(h)) || [])[1] || '';
    const c = digest(pairs.slice(1).map((p) => so(p[1])).join('|'));
    return { tipo, nome, data: '', carimbo, a: 'a' + digest(carimbo || so(nome)), b: 'b' + c, c, campos: {} };   // mesmo nome e mesmas respostas = a mesma ficha, ainda que o carimbo mude de formato
  }
  const d = Docs.contractFromForm({ pairs }), quem = d.cpf.replace(/\D/g, '') || so(d.responsavel), data = isoBR(d.data);
  const campos = { 'nome da criança': d.aniversariante, telefone: d.telefone, 'endereço da festa': d.enderecoEvento, 'início': d.inicio, fim: d.fim, kit: d.kit, 'serviço adicional': d.adicional };
  return { tipo, nome: d.responsavel, data, carimbo, a: 'a' + digest(carimbo || quem + data), b: 'b' + digest(quem + '|' + data), c: digest(Object.values(campos).map(so).join('|')), campos };
}
const msCarimbo = (s) => { const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4}) (\d{1,2}):(\d{2})/); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] + 3, +m[5]) : null };
// vistos: { marca: digest do conteúdo }. jaTem(m): a sala já tem essa resposta (ou o documento dela)? Só é usado na primeira vez deste controle.
export function respostasNovas({ cab, linhas, tipo, vistos, jaTem = () => true, agora = Date.now(), diasMigra = 10, desde = 0 }) {
  const novas = [], V = { ...(vistos || {}) }, porB = new Map();
  for (const l of linhas) {
    const m = marcas(cab, l, tipo), t = msCarimbo(m.carimbo);
    if (!m.nome && !m.data) continue;
    const anterior = m.b ? porB.get(m.b) : null; if (m.b) porB.set(m.b, m);
    const viu = V[m.a] != null || (m.b && V[m.b] != null);
    if (!vistos) {                                                       // estreia deste controle: só resgata resposta recente que a sala nunca recebeu
      if (t && t >= Math.max(agora - diasMigra * 864e5, desde) && !anterior && !jaTem(m)) novas.push({ m, linha: l, repetida: false, mudou: [] });
    } else if (!viu) novas.push({ m, linha: l, repetida: false, mudou: [] });
    else if (V[m.a] == null && m.b && V[m.b] !== m.c) {                  // mesma pessoa e mesma festa, resposta nova com conteúdo diferente
      const mudou = anterior ? Object.keys(m.campos).filter((k) => so(m.campos[k]) !== so(anterior.campos[k])).map((k) => `${k}: ${m.campos[k] || 'em branco'}`) : [];
      novas.push({ m, linha: l, repetida: true, mudou });
    }
    V[m.a] = m.c; if (m.b) V[m.b] = m.c;
  }
  return { novas: novas.sort((x, y) => (msCarimbo(x.m.carimbo) || 0) - (msCarimbo(y.m.carimbo) || 0)), vistos: V };
}
export const linhaTexto = (cab, linha) => { const c = (v) => String(v ?? '').replace(/[\t\n\r]+/g, ' ').trim(); return cab.map(c).join('\t') + '\n' + cab.map((_, i) => c(linha[i])).join('\t') };

/* ---------------- documento já gerado? ---------------- */
// Compara nome + data da festa no nome do arquivo, sem depender de quem veio antes (a mesma resposta pode chegar duas vezes).
const nomeArq = (n) => dobra(n).replace(/%20/g, ' ').replace(/20(?=[a-z])/g, ' ').replace(/[_]+/g, ' ').replace(/\s+/g, ' ');
export function jaGerado(arquivos, { tipo, nome, data, ts }) {
  const toks = Docs.nameTokens(nome); if (!toks.length) return false;
  const pre = tipo === 'recreacao' ? /^recreacao/ : /^contrato le brinquet/, dm = data ? `${data.slice(8, 10)} ${data.slice(5, 7)} ${data.slice(0, 4)}` : '';
  return arquivos.some((a) => {
    const n = nomeArq(a.n); if (!pre.test(n)) return false;
    const nt = new Set(Docs.nameTokens(n)); if (!toks.every((t) => nt.has(t))) return false;
    if (tipo !== 'recreacao' && dm && /\d{2} \d{2} \d{4}/.test(n)) return n.includes(dm);
    return a.ts > ts - 20 * 864e5;
  });
}

/* ---------------- festas: contratos + logística numa lista só ---------------- */
export function festasDosContratos(cab, linhas, hoje, { antes = 14, depois = 400 } = {}) {
  const de = soma(hoje, -antes), ate = soma(hoje, depois), por = new Map();
  for (const l of linhas) {
    const pairs = cab.map((h, i) => [limpa(h), limpa(l[i])]), d = Docs.contractFromForm({ pairs }), data = isoBR(d.data);
    if (!data || data < de || data > ate || !d.responsavel) continue;
    const quem = d.cpf.replace(/\D/g, '') || so(d.responsavel), b = bairroDe('', d.enderecoEvento);
    por.set(quem + '|' + data, { data, inicio: min(d.inicio), fim: min(d.fim), mae: capa(d.responsavel), crianca: capa(d.aniversariante), tel: d.telefone, endereco: d.enderecoEvento, bairro: b ? b.nome : '', kit: d.kit, servicos: /^(n\/?a|n[aã]o|nenhum|-)?$/i.test(d.adicional) ? '' : d.adicional });
  }
  return [...por.values()].sort((a, b) => a.data.localeCompare(b.data) || (a.inicio ?? 0) - (b.inicio ?? 0));
}
const partesFesta = (s) => { const [mae, ...r] = String(s || '').split(/\s+[—–-]\s+/), cri = r.join(' '); return { mae: limpa(mae), crianca: /festa|infantil|\banos\b|confraterniza|empresa/i.test(cri) ? '' : limpa(cri) } };
function combina(c, l) {   // nota de 0 a 5: o quanto a linha da logística é a festa daquele contrato
  const a = Docs.nameTokens(c.mae), t = new Set(Docs.nameTokens(l.festa)), k = Docs.nameTokens(c.crianca)[0];
  let n = 0; if (a[0] && t.has(a[0])) n += 2; if (a.slice(1).some((x) => t.has(x))) n += 1.5; if (k && t.has(k)) n += 1.5; if (n && c.inicio != null && c.inicio === l.inicio) n += .5;
  return n;
}
export function juntaFestas(contratos, linhas, hoje) {   // linhas = festas da logística já conferidas (docs.conferirLogistica)
  const out = [], usados = new Set();
  for (const l of linhas) {
    const cs = contratos.map((c, i) => [combina(c, l), i]).filter(([n, i]) => n >= 2 && contratos[i].data === l.data && !usados.has(i)).sort((a, b) => b[0] - a[0]);
    const c = cs.length ? contratos[cs[0][1]] : null; if (c) usados.add(cs[0][1]);
    const pf = partesFesta(l.festa), b = bairroDe(l.bairro, l.endereco || c?.endereco);
    out.push({ ...l, mae: c?.mae || pf.mae, crianca: pf.crianca || c?.crianca || '', tel: c?.tel || '', endereco: l.endereco || c?.endereco || '', bairro: l.bairro || b?.nome || '', kit: l.kit || c?.kit || '', servicos: l.servicos || c?.servicos || '', inicio: l.inicio ?? c?.inicio ?? null, fim: l.fim ?? c?.fim ?? null, log: true, contrato: !!c, regiao: b?.regiao || 'Rio' });
  }
  contratos.forEach((c, i) => { if (!usados.has(i)) out.push({ ...c, log: false, contrato: true, regiao: bairroDe(c.bairro, c.endereco)?.regiao || 'Rio', alertas: [] }) });
  out.sort((a, b) => a.data.localeCompare(b.data) || (a.inicio ?? 0) - (b.inicio ?? 0));
  const ids = new Map();
  for (const f of out) { const base = f.data.slice(5).replace('-', '') + ':' + so(Docs.nameTokens(f.mae).slice(0, 2).join('')).slice(0, 14), n = (ids.get(base) || 0) + 1; ids.set(base, n); f.id = n > 1 ? base + n : base }
  return out;
}

// a festa de uma mãe pelo nome: a próxima, ou a última que passou (a ficha de recreação não traz a data da festa)
export function festaDaMae(nome, festas, hoje) {
  const q = Docs.nameTokens(nome); if (!q.length) return null;
  const xs = festas.filter((f) => { const t = new Set(Docs.nameTokens(f.mae)); return t.has(q[0]) && (q.length < 2 || q.slice(1).some((x) => t.has(x))) });
  return xs.find((f) => f.data >= hoje) || xs.at(-1) || null;
}

/* ---------------- equipe: quem está em cada festa ---------------- */
export function pessoasDe(txt) {
  return String(txt || '').replace(/\bn\s*\/\s*a\b/gi, '').replace(/\ba definir[^+,;]*/gi, '').split(/,|\/|;|\+|\s+e\s+/).map((x) => limpa(x.replace(/\(.*?\)/g, '')).replace(/\s*-\s*$/, '')).filter((x) => x && x.length > 1 && !/^—$|vaga|treinamento|novata|^apoio$|definir/i.test(x));
}
export const temNovata = (f) => /treinamento|novata/i.test(`${f.monitoras || ''} ${f.montagem || ''}`);
export function motoristaDe(txt) { const n = limpa(String(txt || '').replace(/\(.*?\)/g, '')).replace(/\s*\d+\s*[a-z]?$/i, '').trim(); return !n || /uber|lalamove|definir|^n\/?a$|^-$/i.test(n) ? '' : n }
const nossa = (nome) => /(a|lene|iele|iane|ane|elle|elly|eli)$/.test(dobra(p1(nome))) && !/^(luca|joshua|noah)$/.test(dobra(p1(nome))) ? 'Nossa' : 'Nosso';
const quemVai = (f) => [...new Set([...pessoasDe(f.monitoras), ...pessoasDe(f.montagem), ...pessoasDe(f.recreadores)])];
const monta = (f) => new Set(pessoasDe(f.montagem).map(so));

// Mensagens "Equipe Le Brinquet" que a Maria já mandou: dali saem nome completo e CPF para a portaria
const PAPEL = /^\W*(motorista|monitor[a]?|recreador[a]?|montador[a]?|auxiliar)\b[\s\dº°:.]*\W*$/i;
export function leEquipe(texto) {
  const t = String(texto || ''); if (!/equipe\s+le\s*brinquet/i.test(t)) return [];
  const out = []; let papel = '', cur = null;
  for (const raw of t.split('\n')) {
    let l = limpa(raw.replace(/[*_]/g, ' ')); if (!l || /equipe\s+le\s*brinquet/i.test(l)) continue;
    const pp = l.match(PAPEL); if (pp) { papel = dobra(pp[1]); cur = null; continue }
    const mesma = l.match(/^\W*(motorista|monitora?|recreadora?|montadora?|auxiliar)\s*\d*\s*[:\-–]?\s+(?=\S)/i); if (mesma) { papel = dobra(mesma[1]); cur = null; l = l.slice(mesma[0].length) }
    const cpf = l.match(/(\d{3}\.?\s?\d{3}\.?\s?\d{3}\s?-?\s?\d{2})(?!\d)/), placa = l.match(/\b([a-z]{3}[- ]?\d[a-z0-9]\d{2})\b/i);
    const nome = limpa(l.replace(/\d.*$/, '').replace(/^nome\s*:?\s*/i, '').replace(/\b(cpf|rg|doc\w*)\b.*$/i, '').replace(/[-–—:.,\s]+$/, ''));
    if (nome && nome.split(' ').length >= 2 && !/^\W*$/.test(nome) && !placa) { cur = { papel, nome: capa(nome), cpf: '' }; out.push(cur) }
    if (cpf && cur && !cur.cpf) { const d = cpf[1].replace(/\D/g, ''); cur.cpf = `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` }
    if (placa && cur) cur.placa = placa[1].toUpperCase();
  }
  return out.filter((p) => p.cpf);
}
export function cpfOk(cpf) {
  const d = String(cpf || '').replace(/\D/g, ''); if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); return (s * 10) % 11 % 10 };
  return dv(9) === +d[9] && dv(10) === +d[10];
}
export function achaPessoa(nome, equipe) {
  const q = Docs.nameTokens(nome); if (!q.length) return null;
  const c = (igual) => equipe.filter((p) => { const t = Docs.nameTokens(p.nome); return q.every((x) => t.some((u) => u === x || (!igual && x.length >= 3 && u.startsWith(x)))) });
  const e = c(true); if (e.length === 1) return e[0]; if (e.length > 1) return null;
  const f = c(false); return f.length === 1 ? f[0] : null;
}
export function portaria(f, equipe = []) {
  const mot = [...new Set([motoristaDe(f.motoIda), motoristaDe(f.motoVolta)].filter(Boolean))], falta = [], L = ['*Equipe Le Brinquet*', ''];
  const bloco = (titulo, nome) => { const p = achaPessoa(nome, equipe); if (!p) falta.push(nome); L.push(`*${titulo}*`, p ? p.nome : nome, `CPF: ${p ? p.cpf : '____'}`, ...(p?.placa ? [`Placa: ${p.placa}`] : []), '') ; if (p && !cpfOk(p.cpf)) falta.push(`${nome} (confira o CPF)`) };
  mot.forEach((n, i) => bloco(mot.length > 1 ? `Motorista ${i + 1}` : 'Motorista', n));
  [...new Set([...pessoasDe(f.monitoras), ...pessoasDe(f.montagem)])].forEach((n, i) => bloco(`Monitora ${i + 1}`, n));
  pessoasDe(f.recreadores).forEach((n, i) => bloco(`Recreador ${i + 1}`, n));
  const avisos = []; if (falta.length) avisos.push(`Sem CPF guardado: ${falta.join(', ')}. Complete e mande a mensagem também aqui na sala: eu guardo para a próxima.`);
  if (/uber|lalamove/i.test(`${f.motoIda || ''} ${f.motoVolta || ''}`)) avisos.push('Frete por aplicativo: os dados do motorista só saem no dia.');
  return { texto: L.join('\n').trim(), falta, aviso: avisos.join(' ') };
}

/* ---------------- textos (a Maria pode trocar cada um; ficam guardados na sala) ---------------- */
export const TEXTOS = {
  prefestaCobrar: 'Bom dia, {mae}! Tudo bem? 🥰\n\nPassando só para lembrar você de responder o pré-festa, por favor, para conseguirmos organizar tudo certinho.{falta}\n\nObrigada! 💕',
  horaExtra: 'Bom dia, {mae}! Tudo bem? Esperamos que a festa {de_crianca} tenha sido incrível! Ficou pendente o pagamento da hora extra. Qualquer dúvida, estou por aqui.',
  recreacaoForm: 'Bom dia, {mae}! Para a recreação da festa {de_crianca} ficar com a carinha da criança, responda este formulário rapidinho:\n[cole aqui o link do formulário]',
  musicaForm: '',
  novata: '',
  veterana: 'Oi, {nome}! Na festa de {dia} teremos uma monitora novata. Conto com você para acolher e orientar, tá?',
  saldo: 'Bom dia, {mae}! Tudo bem? A festa {de_crianca} está chegando ({data})! Passando para lembrar do pagamento do restante. Qualquer dúvida, estou por aqui.',
  brinquedosEscolher: 'Bom dia! Tudo bem? Já escolheu os brinquedos para a festa? Se quiser, te ajudo a montar o espaço ideal!',
  pixReserva: 'Bom dia! Tudo bem? Só para lembrar que a data fica garantida assim que recebermos o pix da reserva. Qualquer dúvida, estou por aqui!',
  motoristas: 'Oi, {nome}! Tudo bem? Você pode fazer frete {quando}? Me diz os dias e horários que você consegue, por favor 🙏',
  fichaRecreador: 'Oi, {nome}! Segue a ficha da recreação de {dia}, {horario}, {em_bairro}. Festa {de_crianca} 🎉',
  chuva: 'Oi, {mae}! Tudo bem? A previsão está indicando chuva para o dia da festa 🌧️ Vocês têm uma área totalmente coberta para montarmos o espaço, caso precise? Os tatames não podem ficar molhados.',
  imagem: 'Oi, {nome}! Atenção: na festa de {dia} a família NÃO autorizou uso de imagem. Não fotografar as crianças, por favor.',
  fotos: 'Oi, {nome}! Fotos do local da montagem de {dia}, {em_bairro}:',
  horarioMotorista: '{saudacao}, {mae}!!\n\n⏰ Horário de chegada dos brinquedos:\n\n{motorista} deixará os brinquedos {janela}, a montagem chegará depois.\n\nDesejamos uma excelente festa!!',
};
const preenche = (t, v) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => v[k] ?? '').replace(/[ \t]+([,.!?])/g, '$1').replace(/ {2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
export function janela(l) {   // 1h30 a partir da meia hora cheia antes da chegada prevista, nunca antes da liberação da mãe
  if (l.chegada == null) return '';
  const t = l.chegada - 15, ini = Math.max(Math.floor(t / 30) * 30, l.liberacao ?? 0);
  return `entre ${hora(ini)} e ${hora(ini + 90)}`;
}

/* ---------------- a rotina da semana (os cartões do Trello) ---------------- */
export const ROTINA = {
  1: [['Enviar script pré festa para as mães da semana', 'prefesta'], ['Confirmar monitoras da semana', 'confirmar'], ['Confirmar com o Lekolé/Juan a musicalização do fds', 'musicaConfirmar'], ['Verificar postagem da Bodytech (se tiver festa parceria)'], ['Verificar hora extra pendente das festas do fds', 'horaExtra'], ['Fazer ping nas mensagens da semana passada']],
  2: [['Enviar arquivo de brinquedos para o grupo do Administrativo', 'brinquedos'], ['Cobrar respostas do script pré festa', 'prefestaCobrar'], ['Enviar script para as monitoras confirmadas', 'script'], ['Enviar forms para as mães que têm recreação', 'recreacaoForm'], ['Fechar planilha de logística e avisar a Nathalia', 'status'], ['Enviar pós festa para monitores e recreadores', 'posFesta'], ['Mandar pré festa respondido para NARA (SP) ou MARIA (Serra)', 'regional']],
  3: [['Ver no calendário clientes em roxo (brinquedos) e vermelho (PIX da reserva)', 'calendario'], ['Mandar msg para os motoristas perguntando se podem', 'motoristas'], ['Enviar script de frete e FIXAR a msg no grupo', 'frete'], ['Enviar o forms que a mãe preencheu para os recreadores', 'fichaRecreador'], ['Enviar perguntas sobre musicalização para as mães', 'musicaForm'], ['Enviar para Lekolé as respostas da musicalização'], ['Enviar no grupo Administrativo as festas com grama (separar a lona)', 'lona']],
  4: [['Enviar logística no grupo Administrativo', 'logistica'], ['Lembrete de pagamento para mães que não pagaram 100%', 'saldo'], ['Checar se todas as monitoras estão com script', 'script'], ['Enviar dados da equipe para a portaria (quem pediu)', 'portaria'], ['Msg padrão para as monitoras NOVATAS', 'novata'], ['Avisar as veteranas que terá monitora novata', 'veterana'], ['Verificar postagem Bodytech']],
  5: [['Preencher o Trello "Festas da Semana" da próxima semana', 'proxima'], ['Enviar para a Nati as mães que faltam pagar', 'nati'], ['Ver previsão de chuva e checar se todas têm plano B', 'chuva'], ['Msg de não autorização de imagem para monitoras', 'imagem'], ['Enviar fotos do local para as monitoras que montam', 'fotos'], ['Enviar para as mães o horário que o motorista chegará', 'horarioMotorista']],
};
// tarefas que só saem com a planilha de logística da semana
const PRECISA_LOG = new Set(['confirmar', 'brinquedos', 'script', 'status', 'frete', 'logistica', 'portaria', 'novata', 'veterana', 'horarioMotorista', 'fotos', 'imagem']);

// ctx: { hoje, festas (juntaFestas), motoristas:[nomes], equipe:[{nome,cpf}], recreacao:[{nome,ts}], textos:{chave:texto}, chuva:{id:{prob,mm}}, saudacao }
export function mensagens(chave, ctx) {
  const { hoje } = ctx, seg = segundaDe(hoje), dom = soma(seg, 6), F = ctx.festas || [];
  const entre = (a, b) => F.filter((f) => f.data >= a && f.data <= b), semana = entre(hoje, dom), noLog = semana.filter((f) => f.log);
  const T = (k) => ctx.textos?.[k] ?? TEXTOS[k] ?? '';
  const quando = (f) => `${DCURTO[dow(f.data)]} ${diaMes(f.data)}${f.inicio != null ? ' · ' + faixa(f.inicio, f.fim) : ''}`;
  const dia = (f) => `${DIA[dow(f.data)]} ${diaMes(f.data)}`;
  const brinq = (f) => [f.kit, ...String(f.servicos || '').split(/\s*\+\s*/).filter((x) => !/recrea|musicaliza|monitora/i.test(x))].filter((x) => x && !/^sem kit$/i.test(x)).join(' + ') || 'sem kit';
  const kit = (f) => [f.kit, f.servicos].filter((x) => x && !/^sem kit$/i.test(x)).join(' + ') || 'sem kit';
  const vars = (f, extra = {}) => ({ mae: p1(f.mae), crianca: f.crianca, de_crianca: f.crianca ? Docs.artigoDe(f.crianca) : 'de vocês', data: diaMes(f.data), dia: dia(f), horario: faixa(f.inicio, f.fim), bairro: f.bairro || 'local a confirmar', em_bairro: emBairro(f.bairro), endereco: f.endereco, saudacao: ctx.saudacao || 'Bom dia', ...extra });
  const item = (f, texto, x = {}) => ({ id: `${chave}:${f.id}${x.sub ? ':' + x.sub : ''}`.slice(0, 60), para: x.para ?? f.mae, quando: x.quando ?? quando(f), tel: x.tel ?? (x.para != null ? '' : f.tel), textos: Array.isArray(texto) ? texto : [{ t: '', x: texto }], aviso: x.aviso || '', grupo: !!x.grupo });
  const grupo = (sub, para, texto, x = {}) => ({ id: `${chave}:${hoje.slice(5).replace('-', '')}:${sub}`.slice(0, 60), para, quando: x.quando || '', tel: '', textos: [{ t: '', x: texto }], aviso: x.aviso || '', grupo: true });
  const semMod = (k) => !T(k).trim();
  let itens = [], dica = '', vazio = 'Nada para mandar aqui hoje.', modelo = null, acao = null;
  // uma mensagem por pessoa da equipe, juntando as festas dela
  const porPessoa = (fs, quem, monta1) => { const M = new Map(); for (const f of fs) for (const n of quem(f)) { const k = so(n); if (!M.has(k)) M.set(k, { nome: n, fs: [] }); M.get(k).fs.push(f) } return [...M.values()].sort((a, b) => a.nome.localeCompare(b.nome)).map(({ nome, fs: xs }) => ({ id: `${chave}:${xs.at(-1).data.slice(5).replace('-', '')}:${so(nome)}`.slice(0, 60), para: nome, quando: xs.map((f) => `${DCURTO[dow(f.data)]} ${diaMes(f.data)}`).join(' e '), tel: '', textos: [{ t: '', x: monta1(nome, xs) }], aviso: '' })) };

  if (chave === 'prefesta') {
    dica = 'Mães com festa até domingo. São 3 mensagens, na ordem.'; vazio = 'Nenhuma festa até domingo.';
    itens = semana.map((f) => item(f, Docs.preFesta({ mae: f.mae, crianca: f.crianca, inicio: hhmm(f.inicio), fim: hhmm(f.fim) }).map((m) => ({ t: m.titulo.replace(/^Mensagem (\d) · /, '$1 · '), x: m.texto })), { aviso: f.inicio == null ? 'Sem horário na planilha: complete antes de mandar.' : f.log && f.liberacao != null && limpa(f.procurar) ? `Já respondeu: liberação às ${hora(f.liberacao)}, procurar ${f.procurar}.` : '' }));
  } else if (chave === 'confirmar') {
    dica = 'Uma mensagem por pessoa, com todas as festas dela na semana.'; vazio = 'Nenhuma monitora escalada até domingo na planilha.';
    itens = porPessoa(noLog, quemVai, (n, fs) => `Oi, ${chama(n)}! Tudo bem? Passando para confirmar a sua escala:\n\n${fs.map((f) => `• ${dia(f)} · ${f.bairro} · festa das ${hora(f.inicio)} às ${hora(f.fim)}${monta(f).has(so(n)) && f.montIni != null ? ` · montagem às ${hora(f.montIni)}` : ''}`).join('\n')}\n\nPode confirmar para mim, por favor? 💛`);
  } else if (chave === 'musicaConfirmar') {
    const fs = semana.filter((f) => /musicaliza/i.test(f.servicos)); vazio = 'Nenhuma festa com musicalização até domingo.';
    if (fs.length) itens = [grupo('juan', 'Juan (Lekolé)', `Oi, Juan! Confirmando a musicalização desta semana:\n\n${fs.map((f) => `• ${dia(f)}, ${faixa(f.inicio, f.fim)}, ${emBairro(f.bairro)}${f.endereco ? ` (${f.endereco})` : ''}`).join('\n')}\n\nTudo certo?`)];
  } else if (chave === 'horaExtra') {
    dica = 'Festas dos últimos dias. Mande só para quem passou do horário.'; vazio = 'Nenhuma festa nos últimos dias.'; modelo = chave;
    itens = entre(soma(hoje, -4), soma(hoje, -1)).map((f) => item(f, preenche(T(chave), vars(f))));
  } else if (chave === 'brinquedos') {
    dica = 'O PDF do acervo sai em Criar › Acervo. Aqui vai a lista por festa.'; acao = 'acervo';
    const fs = noLog.filter((f) => f.classe); vazio = 'Nenhuma festa com brinquedos até domingo na planilha.';
    if (fs.length) itens = [grupo('lista', 'Grupo Administrativo', `*Brinquedos para separar · até ${diaMes(dom)}*\n\n${fs.map((f) => `• *${DCURTO[dow(f.data)]} ${diaMes(f.data)}* · ${p1(f.mae)}${f.crianca ? ` (${f.crianca})` : ''}: ${brinq(f)}${temGrama(f) ? ' + LONA (grama/terra)' : ''}`).join('\n')}`)];
  } else if (chave === 'prefestaCobrar') {
    dica = 'Quem ainda está sem horário de liberação ou sem contato no local.'; vazio = 'Todas as mães da semana já responderam ✓'; modelo = chave;
    itens = semana.map((f) => { const falta = f.log && f.classe ? [f.liberacao == null && 'a partir de que horas o motorista pode chegar', !limpa(f.procurar) && 'quem procurar no local (nome e telefone)'].filter(Boolean) : []; return { f, falta } })
      .filter(({ f, falta }) => falta.length || !f.log).map(({ f, falta }) => item(f, preenche(T(chave), vars(f, { falta: falta.length ? `\n\nSó falta me dizer:\n${falta.map((x) => '• ' + x).join('\n')}` : '' })), { aviso: f.log ? '' : 'Ainda não está na planilha da logística: veja se ela já respondeu.' }));
  } else if (chave === 'script') {
    dica = 'Uma mensagem por pessoa, com endereço, horários e contato.'; vazio = 'Nenhuma monitora escalada até domingo na planilha.';
    itens = porPessoa(noLog, quemVai, (n, fs) => `Oi, ${chama(n)}! ${fs.length > 1 ? 'Seguem os dados das suas festas' : `Seguem os dados da festa de ${dia(fs[0])}`} 🎈\n\n${fs.map((f) => { const outras = quemVai(f).filter((x) => so(x) !== so(n)); return [fs.length > 1 ? `*${dia(f)}*` : '', `📍 ${f.endereco || f.bairro}${f.bairro && f.endereco && !dobra(f.endereco).includes(dobra(f.bairro)) ? ' · ' + f.bairro : ''}`, `🎉 Festa: ${hhmm(f.inicio)} às ${hhmm(f.fim)}`, f.montIni != null ? `🧩 Montagem: ${hhmm(f.montIni)} às ${hhmm(f.montFim)}${monta(f).size ? ` (${pessoasDe(f.montagem).map(p1).join(' e ')})` : ''}` : '', `🧸 ${kit(f)}`, f.procurar ? `☎️ Procurar: ${f.procurar}` : '', outras.length ? `👩 Com você: ${outras.join(', ')}` : ''].filter(Boolean).join('\n') }).join('\n\n')}\n\nQualquer dúvida, me chama!`);
  } else if (chave === 'recreacaoForm') {
    const fs = entre(hoje, soma(hoje, 14)).filter((f) => /recrea/i.test(f.servicos)), resp = (f) => (ctx.recreacao || []).some((r) => { const a = Docs.nameTokens(r.nome), b = new Set(Docs.nameTokens(f.mae)); return r.ts > D(f.data).getTime() - 60 * 864e5 && a[0] && b.has(a[0]) && (a.length < 2 || a.slice(1).some((x) => b.has(x))) });
    dica = 'Festas com recreação nos próximos 14 dias que ainda não responderam.'; vazio = fs.length ? 'Todas as mães com recreação já responderam ✓' : 'Nenhuma festa com recreação nos próximos 14 dias.'; modelo = chave;
    itens = fs.filter((f) => !resp(f)).map((f) => item(f, preenche(T(chave), vars(f)), { aviso: /\[cole/i.test(T(chave)) ? 'Falta o link: toque em ✏️ Mudar o texto e cole o link do formulário uma vez.' : '' }));
  } else if (chave === 'status') {
    if (noLog.length) { const ok = noLog.filter((f) => !f.alertas.length), pd = noLog.filter((f) => f.alertas.length), fora = semana.filter((f) => !f.log);
      itens = [grupo('nathalia', 'Nathalia', `Oi, Nathalia! Status da logística até ${diaMes(dom)} (${noLog.length} festa${noLog.length > 1 ? 's' : ''}):\n\n${pd.length ? `⚠️ Pendentes:\n${pd.map((f) => `• ${DCURTO[dow(f.data)]} ${diaMes(f.data)} · ${p1(f.mae)}: ${f.alertas.join(', ').toLowerCase()}`).join('\n')}\n\n` : ''}${ok.length ? `✅ Prontas: ${ok.map((f) => `${p1(f.mae)} (${DCURTO[dow(f.data)]})`).join(', ')}` : ''}${fora.length ? `\n\n📌 No contrato e fora da planilha: ${fora.map((f) => `${p1(f.mae)} (${DCURTO[dow(f.data)]} ${diaMes(f.data)})`).join(', ')}` : ''}`.trim())] }
  } else if (chave === 'posFesta') {
    const NOME = { monitoria: 'Monitoria', atelie: 'Ateliê', inflavel: 'Inflável' }; dica = 'Festas dos últimos dias, com o questionário certo para cada equipe.'; vazio = 'Nenhuma festa nos últimos dias.';
    itens = entre(soma(hoje, -6), soma(hoje, -1)).filter((f) => f.log).map((f) => item(f, Docs.posFestaPara(f).map((t) => ({ t: NOME[t], x: Docs.POS_FESTA[t] })), { para: quemVai(f).join(', ') || 'Equipe', quando: `${quando(f)} · festa de ${p1(f.mae)}` }));
  } else if (chave === 'regional') {
    const R = { SP: 'Nara', Serra: 'Maria' }; vazio = 'Nenhuma festa em SP ou na Serra nos próximos 10 dias.';
    itens = entre(hoje, soma(hoje, 10)).filter((f) => R[f.regiao]).map((f) => item(f, [`Oi, ${R[f.regiao]}! Pré-festa da festa ${f.crianca ? Docs.artigoDe(f.crianca) : 'de ' + p1(f.mae)} (${dia(f)}, ${faixa(f.inicio, f.fim)}):`, '', `📍 ${f.endereco || f.bairro}`, `🧸 ${kit(f)}`, `🔑 Liberação: ${f.liberacao != null ? hhmm(f.liberacao) : 'a confirmar'}`, `☎️ Procurar: ${f.procurar || 'a confirmar'}`, f.tel ? `📱 Mãe: ${f.mae}, ${fmtTel(f.tel)}` : ''].filter((x, i) => x || i === 1).join('\n'), { para: `${R[f.regiao]} (${f.regiao})`, aviso: f.log && f.liberacao == null ? 'A mãe ainda não respondeu o horário de liberação.' : '' }));
  } else if (chave === 'calendario') {
    dica = 'As cores do calendário a Porta não lê. Os dois textos ficam aqui à mão.'; modelo = null;
    itens = [['roxo', 'Roxo · escolher brinquedos', 'brinquedosEscolher'], ['vermelho', 'Vermelho · PIX da reserva', 'pixReserva']].map(([s, p, k]) => ({ ...grupo(s, p, T(k)), grupo: false }));
  } else if (chave === 'motoristas') {
    const dias = [...new Set(semana.filter((f) => f.classe || !f.log).map((f) => f.data))].sort(), qd = dias.length ? (dias.length === 1 ? `${DIA[dow(dias[0])]} (${diaMes(dias[0])})` : dias.slice(0, -1).map((d) => `${DIA[dow(d)]} (${diaMes(d)})`).join(', ') + ` e ${DIA[dow(dias.at(-1))]} (${diaMes(dias.at(-1))})`) : '';
    dica = 'Quem fez frete nas últimas planilhas.'; vazio = dias.length ? 'Ainda não há motoristas nas planilhas lidas.' : 'Nenhuma festa com frete até domingo.'; modelo = chave;
    if (dias.length) itens = (ctx.motoristas || []).map((n) => ({ id: `motoristas:${seg.slice(5).replace('-', '')}:${so(n)}`.slice(0, 60), para: n, quando: dias.map((d) => `${DCURTO[dow(d)]} ${diaMes(d)}`).join(', '), tel: '', textos: [{ t: '', x: preenche(T(chave), { nome: chama(n), quando: 'nestes dias: ' + qd }) }], aviso: '' }));
  } else if (chave === 'frete') {
    const fs = noLog.filter((f) => f.classe); vazio = 'Nenhum frete até domingo na planilha.';
    if (fs.length) itens = [grupo('grupo', 'Grupo dos motoristas (fixar)', `*Fretes da semana*\n${[...new Set(fs.map((f) => f.data))].map((d) => `\n*${DIA[dow(d)].toUpperCase()} ${diaMes(d)}*\n${fs.filter((f) => f.data === d).map((f) => `• ${f.bairro} · ${kit(f)}\n  depósito ${hhmm(f.saida) || 'a definir'} · chega ${hhmm(f.chegada) || 'a definir'} · busca ${hhmm(f.busca) || 'a definir'}${motoristaDe(f.motoIda) ? ` · ${motoristaDe(f.motoIda)}` : /uber|lalamove/i.test(f.motoIda || '') ? ` · ${limpa(f.motoIda)}` : ' · SEM MOTORISTA'}`).join('\n')}`).join('\n')}`)];
  } else if (chave === 'fichaRecreador') {
    const fs = noLog.filter((f) => pessoasDe(f.recreadores).length); dica = 'Mande junto o arquivo da ficha, que já está na conversa.'; vazio = 'Nenhum recreador escalado até domingo na planilha.'; modelo = chave;
    itens = fs.flatMap((f) => pessoasDe(f.recreadores).map((n) => item(f, preenche(T(chave), vars(f, { nome: chama(n) })), { para: n, sub: so(n).slice(0, 8), quando: `${quando(f)} · festa de ${p1(f.mae)}`, aviso: (ctx.recreacao || []).some((r) => Docs.nameTokens(r.nome)[0] === Docs.nameTokens(f.mae)[0] && r.ts > D(f.data).getTime() - 60 * 864e5) ? '' : 'A mãe ainda não respondeu o formulário de recreação.' })));
  } else if (chave === 'musicaForm') {
    const fs = entre(hoje, soma(hoje, 14)).filter((f) => /musicaliza/i.test(f.servicos)); vazio = 'Nenhuma festa com musicalização nos próximos 14 dias.'; modelo = chave;
    dica = semMod(chave) && fs.length ? 'Cole uma vez as perguntas que você já usa em ✏️ Mudar o texto.' : 'Festas com musicalização nos próximos 14 dias.';
    itens = fs.map((f) => item(f, preenche(T(chave), vars(f)), { aviso: semMod(chave) ? 'Falta o seu texto de musicalização.' : '' }));
  } else if (chave === 'lona') {
    const fs = semana.filter(temGrama); vazio = 'Nenhuma festa com grama ou terra anotada na planilha.';
    if (fs.length) itens = [grupo('grupo', 'Grupo Administrativo', `*Separar LONA (grama ou terra)*\n\n${fs.map((f) => `• ${dia(f)} · ${p1(f.mae)} · ${f.bairro}`).join('\n')}`)];
  } else if (chave === 'logistica') {
    vazio = 'Nenhuma festa até domingo na planilha.';
    itens = [...new Set(noLog.map((f) => f.data))].map((d) => grupo('d' + d.slice(8), 'Grupo Administrativo', Docs.mensagemLogistica({ data: d, linhas: noLog.filter((f) => f.data === d) }), { quando: `${DIA[dow(d)]} ${diaMes(d)}` }));
  } else if (chave === 'saldo') {
    dica = 'Festas dos próximos 10 dias. Mande só para quem ainda não pagou tudo.'; vazio = 'Nenhuma festa nos próximos 10 dias.'; modelo = chave;
    itens = entre(hoje, soma(hoje, 10)).map((f) => item(f, preenche(T(chave), vars(f))));
  } else if (chave === 'portaria') {
    dica = 'Só para as mães que pediram. Os CPFs vêm das mensagens de equipe que você já mandou aqui.'; vazio = 'Nenhuma festa com equipe até domingo na planilha.';
    itens = noLog.filter((f) => quemVai(f).length || motoristaDe(f.motoIda)).map((f) => { const p = portaria(f, ctx.equipe); return item(f, p.texto, { aviso: p.aviso }) });
  } else if (chave === 'novata') {
    const fs = noLog.filter(temNovata); vazio = 'Nenhuma vaga de treinamento até domingo na planilha.'; modelo = chave;
    dica = semMod(chave) && fs.length ? 'Cole uma vez a sua mensagem padrão em ✏️ Mudar o texto.' : '';
    itens = fs.map((f) => item(f, preenche(T(chave), vars(f, { nome: '' })), { para: 'Monitora novata', quando: `${quando(f)} · ${f.bairro}`, aviso: semMod(chave) ? 'Falta a sua mensagem padrão para novatas.' : '' }));
  } else if (chave === 'veterana') {
    vazio = 'Nenhuma vaga de treinamento até domingo na planilha.'; modelo = chave;
    itens = noLog.filter(temNovata).flatMap((f) => pessoasDe(f.monitoras).map((n) => item(f, preenche(T(chave), vars(f, { nome: chama(n) })), { para: n, sub: so(n).slice(0, 8), quando: `${quando(f)} · ${f.bairro}` })));
  } else if (chave === 'proxima') {
    const a = soma(seg, 7), b = soma(seg, 13), fs = entre(a, b); vazio = `Nenhuma festa de ${diaMes(a)} a ${diaMes(b)} nos contratos.`; dica = 'Vem da planilha de contratos. Confira cancelamentos.';
    if (fs.length) itens = [{ ...grupo('trello', 'Trello · Festas da Semana', `*Festas de ${diaMes(a)} a ${diaMes(b)}*\n${[...new Set(fs.map((f) => f.data))].map((d) => `\n*${DIA[dow(d)].toUpperCase()} ${diaMes(d)}*\n${fs.filter((f) => f.data === d).map((f) => `• ${f.mae}${f.crianca ? ` (${f.crianca})` : ''} · ${faixa(f.inicio, f.fim)} · ${kit(f)}${f.bairro ? ' · ' + f.bairro : ''}`).join('\n')}`).join('\n')}`), grupo: false }];
  } else if (chave === 'nati') {
    const fs = entre(hoje, soma(hoje, 10)); dica = 'A Porta não vê os pagamentos: apague da lista quem já pagou.'; vazio = 'Nenhuma festa nos próximos 10 dias.';
    if (fs.length) itens = [{ ...grupo('nati', 'Nati', `Oi, Nati! Pagamentos em aberto dos próximos dias:\n\n${fs.map((f) => `• ${diaMes(f.data)} · ${f.mae}`).join('\n')}`), grupo: false, aviso: 'Lista com todas as festas dos próximos 10 dias.' }];
  } else if (chave === 'chuva') {
    modelo = chave; const fs = entre(hoje, soma(hoje, 6)), C = ctx.chuva || {}; vazio = 'Nenhuma festa nos próximos 7 dias.';
    const risco = fs.filter((f) => C[f.id] && chove(C[f.id])), sem = fs.filter((f) => !C[f.id]);
    dica = fs.length ? fs.map((f) => `${p1(f.mae)} ${DCURTO[dow(f.data)]}: ${C[f.id] ? `${chove(C[f.id]) ? '🌧️' : '☀️'} ${C[f.id].prob}%` : 'sem previsão'}`).join(' · ') : '';
    if (fs.length && !risco.length) vazio = sem.length === fs.length ? 'Ainda sem previsão para essas festas.' : 'Sem chuva prevista no horário das festas ☀️';
    itens = risco.map((f) => item(f, preenche(T(chave), vars(f)), { aviso: `${C[f.id].prob}% de chance de chuva no horário${C[f.id].mm >= 1 ? `, ${String(C[f.id].mm).replace('.', ',')} mm` : ''}.` }));
  } else if (chave === 'imagem') {
    dica = 'Use só para as famílias que não autorizaram.'; vazio = 'Nenhuma monitora escalada até domingo na planilha.'; modelo = chave;
    itens = noLog.flatMap((f) => quemVai(f).map((n) => item(f, preenche(T(chave), vars(f, { nome: chama(n) })), { para: n, sub: so(n).slice(0, 8), quando: `${quando(f)} · festa de ${p1(f.mae)}` })));
  } else if (chave === 'fotos') {
    dica = 'Junte as fotos que a mãe mandou.'; vazio = 'Ninguém escalado para montar até domingo na planilha.'; modelo = chave;
    itens = noLog.flatMap((f) => pessoasDe(f.montagem).map((n) => item(f, preenche(T(chave), vars(f, { nome: chama(n) })), { para: n, sub: so(n).slice(0, 8), quando: `${quando(f)} · festa de ${p1(f.mae)}` })));
  } else if (chave === 'horarioMotorista') {
    dica = 'Janela de 1h30 a partir da chegada prevista, nunca antes da liberação.'; vazio = 'Nenhuma festa com frete até domingo na planilha.'; modelo = chave;
    itens = noLog.filter((f) => f.classe).map((f) => { const m = motoristaDe(f.motoIda), j = janela(f); return item(f, preenche(T(chave), vars(f, { motorista: m ? `${nossa(m)} motorista ${m}` : 'Nosso motorista', janela: j || '[horário a confirmar]' })), { aviso: [!j && 'Sem horário de chegada na planilha.', f.alertas?.length && `Pendente: ${f.alertas.join(', ').toLowerCase()}.`].filter(Boolean).join(' ') }) });
  }
  // sem a planilha da semana, dá para saber quais festas existem, mas não a equipe nem os horários
  const semPlanilha = PRECISA_LOG.has(chave) && !noLog.length && (chave !== 'status' || !itens.length);
  if (semPlanilha) {
    const q = `${semana.length} festa${semana.length > 1 ? 's' : ''}`, velha = !ctx.logAte || ctx.logAte < hoje; itens = [];
    vazio = !semana.length ? 'Nenhuma festa até domingo.' : velha ? `Tem ${q} até domingo nos contratos, mas a planilha de logística ligada ainda não é desta semana. Cole o link dela na conversa que eu troco sozinha.` : `Tem ${q} até domingo nos contratos que ainda não ${semana.length > 1 ? 'estão' : 'está'} na planilha de logística.`;
  }
  return { chave, itens, dica: itens.length || chave === 'chuva' ? dica : '', vazio, modelo, acao, semPlanilha: semPlanilha && semana.length > 0 };
}
export const temGrama = (f) => /\bgrama(do)?\b|\bterra\b|\blona\b/i.test([f.obs, f.procurar, f.liberacaoTxt, f.servicos].filter(Boolean).join(' '));
export const chove = (c) => c.prob >= 40 || c.mm >= 1;
export function rotinaDoDia(ctx, wd = dow(ctx.hoje)) {
  return (ROTINA[wd] || []).map(([texto, chave], i) => ({ id: `d${wd}-${i}`, texto, chave: chave || null, m: chave ? mensagens(chave, ctx) : null }));
}
const NOMES = { prefesta: ['pré-festa', 'pré-festas'], confirmar: ['confirmação de equipe', 'confirmações de equipe'], musicaConfirmar: ['mensagem para o Juan'], horaExtra: ['hora extra para conferir', 'horas extras para conferir'], brinquedos: ['lista de brinquedos'], prefestaCobrar: ['cobrança de pré-festa', 'cobranças de pré-festa'], script: ['mensagem com os dados da festa', 'mensagens com os dados da festa'], recreacaoForm: ['pedido do formulário de recreação', 'pedidos do formulário de recreação'], status: ['status para a Nathalia'], posFesta: ['pós-festa', 'pós-festas'], regional: ['pré-festa para a regional', 'pré-festas para a regional'], motoristas: ['mensagem de motorista', 'mensagens de motorista'], frete: ['fretes para o grupo'], fichaRecreador: ['mensagem de recreador', 'mensagens de recreador'], musicaForm: ['mensagem de musicalização', 'mensagens de musicalização'], lona: ['aviso de lona'], logistica: ['logística do dia para o grupo', 'dias de logística para o grupo'], saldo: ['lembrete de pagamento', 'lembretes de pagamento'], portaria: ['lista para a portaria', 'listas para a portaria'], novata: ['mensagem de novata', 'mensagens de novata'], veterana: ['aviso para veterana', 'avisos para veteranas'], proxima: ['lista da próxima semana'], nati: ['lista de pagamentos para a Nati'], chuva: ['aviso de chuva', 'avisos de chuva'], imagem: null, fotos: ['mensagem de fotos do local', 'mensagens de fotos do local'], horarioMotorista: ['horário do motorista para a mãe', 'horários do motorista para as mães'], calendario: null };
export function resumoPronto(ctx) {   // "3 pré-festas, 5 confirmações de equipe e mensagem para o Juan"
  const xs = rotinaDoDia(ctx).filter((t) => t.m?.itens.length && NOMES[t.chave]).map((t) => { const n = t.m.itens.length, [um, varios] = NOMES[t.chave]; return n > 1 ? `${n} ${varios || um}` : varios ? `1 ${um}` : um });
  return xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs.at(-1) : xs[0] || '';
}
// nomes de motoristas que aparecem nas planilhas já lidas, do mais frequente para o menos
export function motoristasDas(linhas) {
  const n = new Map(); for (const l of linhas) for (const t of [l.motoIda, l.motoVolta]) { const m = motoristaDe(t); if (!m) continue; const k = so(m); n.set(k, { nome: n.get(k)?.nome || m, q: (n.get(k)?.q || 0) + 1 }) }
  return [...n.values()].sort((a, b) => b.q - a.q || a.nome.localeCompare(b.nome)).map((x) => x.nome);
}
// histórico das planilhas: ao trocar de semana, a anterior continua disponível para o pós-festa e a hora extra
export function historico(antigas, novas, hoje, planilha = '', dias = 35) {
  const datas = new Set(novas.map((f) => f.data)), de = soma(hoje, -dias);
  return [...antigas.filter((f) => !datas.has(f.data) && !(planilha && f.p === planilha)), ...novas.map((f) => ({ ...f, p: planilha }))].filter((f) => f.data >= de).sort((a, b) => a.data.localeCompare(b.data) || (a.inicio ?? 0) - (b.inicio ?? 0)).slice(-400);
}
