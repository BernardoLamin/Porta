// Porta — API (Neon Function)
import pg from 'pg';
import { attachDatabasePool } from '@neon/functions';
import { createRealtime, rawSql } from '@neon/realtime/server';
import { AwsClient } from 'aws4fetch';
import * as webpushNs from 'web-push';
const webpush = webpushNs.default || webpushNs;
import { createHash, randomUUID, timingSafeEqual, createSign, createHmac, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { parseTriggerDelivery } from '@neon/functions/triggers';
import JSZip from 'jszip';
import * as Docs from '../docs.js';
import * as Rot from '../rotinas.js';
import { parseFormPaste, contractFromForm, parseDateBR, conferirLogistica, fHM, parseLogistica, parseAcervo, ABAS_ACERVO } from '../docs.js';
Rot.usa(Docs);

const pool = new pg.Pool({ connectionString: (process.env.PORTA_DB_URL || process.env.DATABASE_URL || '').replace('sslmode=require', 'sslmode=verify-full'), max: 5 });
attachDatabasePool(pool);

const realtime = createRealtime({ secret: process.env.NEON_REALTIME_SECRET, db: 'neondb' });

const S3 = process.env.S3_ENDPOINT, BUCKET = process.env.S3_BUCKET || 'ponte-media';
const aws = new AwsClient({
  accessKeyId: process.env.S3_KEY_ID,
  secretAccessKey: process.env.S3_SECRET,
  region: process.env.S3_REGION || 'us-east-1',
  service: 's3',
});

// Google Sheets: o "robô" do Porta (conta de serviço) lê só as planilhas compartilhadas com ele. A chave fica em GOOGLE_SA_JSON.
let gTok = null;
const robo = () => { try { return JSON.parse(process.env.GOOGLE_SA_JSON || 'null')?.client_email || null } catch { return null } };
async function googleToken() {
  if (gTok && gTok.exp > Date.now() + 60e3) return gTok.t;
  const sa = JSON.parse(process.env.GOOGLE_SA_JSON || 'null');
  if (!sa?.private_key) throw new Error('o Porta ainda não tem a chave do Google');
  const now = Math.floor(Date.now() / 1000), b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const pedido = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly', aud: sa.token_uri, iat: now, exp: now + 3600 });
  const assinatura = createSign('RSA-SHA256').update(pedido).sign(sa.private_key, 'base64url');
  const r = await fetch(sa.token_uri, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: pedido + '.' + assinatura }) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error('o Google recusou a chave: ' + (j.error_description || j.error || r.status));
  gTok = { t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return gTok.t;
}
// Conta Google da própria Maria (OAuth): o Porta lê as planilhas que ELA já acessa, sem compartilhar com ninguém.
// O token de atualização fica cifrado no banco (kv 'gu:'+sala). Precisa de GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET.
const G_REDIRECT = () => (process.env.PUBLIC_URL || 'https://br-curly-haze-bcx55vqy-porta.compute.c-16.us-east-1.aws.neon.tech') + '/oauth/google';
const gChave = () => createHash('sha256').update('porta-oauth:' + (process.env.GOOGLE_CLIENT_SECRET || '')).digest();
const cifra = (t) => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', gChave(), iv); const x = Buffer.concat([c.update(t, 'utf8'), c.final()]); return [iv, c.getAuthTag(), x].map((b) => b.toString('base64url')).join('.') };
const decifra = (s) => { const [iv, tag, x] = s.split('.').map((b) => Buffer.from(b, 'base64url')); const d = createDecipheriv('aes-256-gcm', gChave(), iv); d.setAuthTag(tag); return Buffer.concat([d.update(x), d.final()]).toString('utf8') };
const assina = (txt) => createHmac('sha256', gChave()).update(txt).digest('base64url').slice(0, 32);
const uTok = new Map();
async function tokenDaConta(room) {
  const c = uTok.get(room); if (c && c.exp > Date.now() + 60e3) return c.t;
  const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', ['gu:' + room]);
  if (!rows[0]) return null;
  const u = JSON.parse(rows[0].v); let rt; try { rt = decifra(u.rt) } catch { throw new Error('a conexão com a conta Google precisa ser refeita: conecte de novo') }
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, refresh_token: rt, grant_type: 'refresh_token' }) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error(j.error === 'invalid_grant' ? 'a conexão com a conta Google expirou ou foi removida: conecte de novo' : 'o Google não renovou o acesso (' + (j.error || r.status) + ')');
  uTok.set(room, { t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 });
  return j.access_token;
}
const pagina = (titulo, texto) => new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#12141c;color:#eceef6;font-family:system-ui,sans-serif;padding:24px;box-sizing:border-box"><div style="max-width:420px;text-align:center"><h1 style="font-size:24px">${titulo}</h1><p style="color:#9aa1b8;line-height:1.5">${texto}</p></div></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });

async function lerPlanilha(id, abas, room) {
  const t = (room && await tokenDaConta(room)) || await googleToken();
  const pede = async (lista) => {
    const u = new URL(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values:batchGet`);
    for (const a of lista) u.searchParams.append('ranges', `'${a}'!A1:AD500`);
    u.searchParams.set('valueRenderOption', 'UNFORMATTED_VALUE'); u.searchParams.set('dateTimeRenderOption', 'SERIAL_NUMBER');
    const r = await fetch(u, { headers: { authorization: 'Bearer ' + t } });
    return { r, j: await r.json().catch(() => ({})) };
  };
  let { r, j } = await pede(abas);
  if (r.status === 400 && abas.length > 1) ({ r, j } = await pede(abas.slice(0, 1)));   // planilha sem a aba Tabelas
  if (!r.ok) throw new Error(r.status === 403 ? (room && uTok.has(room) ? 'a conta Google conectada não tem acesso a essa planilha' : `a planilha não está compartilhada com ${robo()}`) : r.status === 404 ? 'não achei essa planilha (confira o link)' : (j.error?.message || 'erro ' + r.status));
  const S = {}; (j.valueRanges || []).forEach((v, i) => { S[abas[i]] = v.values || [] }); return S;
}
// Planilhas que a sala pode ligar: logística (agenda/alertas), acervo (brinquedos por cliente), contratos e recreação (respostas dos formulários)
const TIPOS_GS = { logistica: 'Logística', acervo: 'Acervo', contratos: 'Dados para contrato', recreacao: 'Recreação (respostas)' };
const gsKey = (tipo, room) => tipo === 'logistica' ? 'gs:' + room : `gs${tipo}:` + room;
async function gsCfg(tipo, room) { const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', [gsKey(tipo, room)]); return rows[0] ? JSON.parse(rows[0].v) : null }
async function gsSalva(tipo, room, cfg) { await pool.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', [gsKey(tipo, room), JSON.stringify(cfg)]) }
async function tokenPara(room) { return (room && await tokenDaConta(room)) || await googleToken() }
async function abasDaPlanilha(id, room) {
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}?fields=properties.title,sheets.properties.title`, { headers: { authorization: 'Bearer ' + await tokenPara(room) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 403 ? 'a conta Google conectada não tem acesso a essa planilha' : r.status === 404 ? 'não achei essa planilha (confira o link)' : (j.error?.message || 'erro ' + r.status));
  return { titulo: j.properties?.title || '', abas: (j.sheets || []).map((x) => x.properties.title) };
}
async function lerFaixas(id, faixas, room, formatado = false) {
  const u = new URL(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values:batchGet`);
  for (const f of faixas) u.searchParams.append('ranges', f);
  u.searchParams.set('valueRenderOption', formatado ? 'FORMATTED_VALUE' : 'UNFORMATTED_VALUE'); if (!formatado) u.searchParams.set('dateTimeRenderOption', 'SERIAL_NUMBER');
  const r = await fetch(u, { headers: { authorization: 'Bearer ' + await tokenPara(room) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || 'erro ' + r.status);
  return (j.valueRanges || []).map((v) => v.values || []);
}
// Utilidades: data de Brasília, kv e mensagem do Agente
const hojeBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
async function kvLe(k) { const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', [k]); if (!rows[0]) return null; try { return JSON.parse(rows[0].v) } catch { return null } }
async function kvGrava(k, v) { await pool.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', [k, JSON.stringify(v)]) }
// id fixo a partir do conteúdo: duas leituras ao mesmo tempo nunca postam a mesma coisa duas vezes
const idDe = (...p) => { const h = createHash('sha256').update(p.join('|')).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}` };
async function postaAgente(room, body, { id = randomUUID(), media = null, ts = Date.now() } = {}) {
  const r = await pool.query('INSERT INTO messages (id, room, dev, sender, body, media, ts) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING', [id, room, 'agente', 'Agente', String(body || '').slice(0, 8000), media, ts]);
  return r.rowCount > 0;
}
const avisaSala = (room, texto) => pushToRoom(room, 'agente', { title: 'Agente', body: texto.split('\n')[0].slice(0, 140), room, tag: 'porta-' + room }).catch((e) => console.error('aviso', e?.message || e));
async function arquivosDaSala(room) {
  const { rows } = await pool.query("SELECT media->>'name' AS n, ts FROM messages WHERE room = $1 AND media IS NOT NULL ORDER BY ts DESC LIMIT 600", [room]);
  return rows.filter((r) => r.n).map((r) => ({ n: r.n, ts: Number(r.ts) }));
}
async function lerRespostas(cfg, room) {
  const { abas } = await abasDaPlanilha(cfg.id, room), aba = cfg.aba && abas.includes(cfg.aba) ? cfg.aba : abas[0];
  const [linhas] = await lerFaixas(cfg.id, [`'${aba}'!A1:BZ3000`], room, true);
  return { aba, cab: (linhas[0] || []).map((c) => String(c ?? '').replace(/[\t\n\r]+/g, ' ').trim()), linhas: linhas.slice(1).filter((l) => l.some((c) => String(c).trim())) };
}
// Só na estreia do controle por marcas: a sala já recebeu essa resposta (mensagem) ou já tem o documento dela?
async function salaJaTem(room, tipo) {
  const { rows } = await pool.query("SELECT body FROM messages WHERE room = $1 AND body LIKE '%' || chr(9) || '%' ORDER BY ts DESC LIMIT 400", [room]);
  const vistas = new Set(), arquivos = await arquivosDaSala(room);
  for (const r of rows) { const f = parseFormPaste(r.body); if (!f || (f.kind === 'contract') !== (tipo === 'contratos')) continue; const m = Rot.marcas(f.pairs.map((x) => x[0]), f.pairs.map((x) => x[1]), tipo); vistas.add(m.a); if (m.b) vistas.add(m.b) }
  return (m) => vistas.has(m.a) || (m.b && vistas.has(m.b)) || Rot.jaGerado(arquivos, { tipo: tipo === 'contratos' ? 'contrato' : 'recreacao', nome: m.nome, data: m.data, ts: Date.now() });
}
// Formulários (contratos e recreação): cada resposta nova vira uma mensagem na sala, com os botões de sempre.
// O controle é por resposta (não por quantidade de linhas): apagar, repetir ou reordenar linhas na planilha não faz perder nem duplicar.
async function sincronizaForm(room, tipo, { primeira = false } = {}) {
  const cfg = await gsCfg(tipo, room); if (!cfg) return null;
  try {
    const { aba, cab, linhas } = await lerRespostas(cfg, room), hoje = hojeBR();
    if (!linhas.length && Number(cfg.total) > 5) throw new Error('a planilha veio vazia agora; mantive a última leitura');
    const kMarcas = `vistos:${tipo}:${room}`, antes = primeira ? null : await kvLe(kMarcas);
    const vistos = antes && antes.id === cfg.id ? antes.m : null;
    const r = Rot.respostasNovas({ cab, linhas, tipo, vistos, desde: cfg.em || 0, jaTem: vistos || primeira ? undefined : await salaJaTem(room, tipo) });   // ao conectar: não despeja o histórico, só o que chegar depois
    // listas curtas usadas pelo painel, pelo bom dia e pelas mensagens prontas (sem CPF nem endereço residencial)
    if (tipo === 'contratos') await kvGrava('fest:' + room, { em: Date.now(), festas: Rot.festasDosContratos(cab, linhas, hoje) });
    else { const i = cab.findIndex((h) => /seu nome/i.test(h)), corte = Date.now() - 120 * 864e5; await kvGrava('rec:' + room, { em: Date.now(), respostas: linhas.map((l) => ({ nome: String(l[i] ?? '').trim(), ts: carimboMs(l[0]) })).filter((x) => x.nome && x.ts > corte) }) }
    // muitas de uma vez (alguém colou um lote ou trocou o formato da planilha): mostra só as últimas, para não encher a conversa
    let novas = 0; const muitas = r.novas.length > 12, mostra = muitas ? r.novas.slice(-5) : r.novas;
    if (muitas) await postaAgente(room, `Entraram ${r.novas.length} respostas de uma vez em ${TIPOS_GS[tipo]}. Mostro as 5 mais recentes; as outras estão em Criar documento › Contrato, buscando pelo nome.`, { id: idDe('lote', room, tipo, r.novas.at(-1).m.a) });
    for (const x of mostra) {
      if (!(await postaAgente(room, Rot.linhaTexto(cab, x.linha), { id: idDe('resp', room, tipo, x.m.a), ts: Date.now() }))) continue;
      novas++;
      if (x.repetida) await postaAgente(room, `🔁 ${x.m.nome} respondeu de novo para a mesma festa.${x.mudou.length ? ` Mudou: ${x.mudou.join(' · ')}.` : ''}`, { id: idDe('mudou', room, tipo, x.m.a) });
      if (tipo === 'recreacao') await fichaAutomatica(room, cab, x).catch((e) => console.error('ficha', e?.message || e));
    }
    if (!vistos || Object.keys(r.vistos).length !== Object.keys(vistos).length || r.novas.length) await kvGrava(kMarcas, { id: cfg.id, m: r.vistos });
    if (novas) avisaSala(room, `${novas} resposta${novas > 1 ? 's' : ''} nova${novas > 1 ? 's' : ''} de ${TIPOS_GS[tipo]}`);
    const { vistos: _v, ...resto } = cfg;
    await gsSalva(tipo, room, { ...resto, aba, ok: Date.now(), erro: null, total: linhas.length });
    return { ok: true, novas, total: linhas.length };
  } catch (e) {
    await gsSalva(tipo, room, { ...cfg, erro: String(e.message || e).slice(0, 200), tentou: Date.now() });
    return { ok: false, erro: String(e.message || e) };
  }
}
const carimboMs = (s) => { const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4}) (\d{1,2}):(\d{2})/); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] + 3, +m[5]) : 0 };
// Ficha de recreação: sai sozinha assim que a mãe responde, já com data e endereço da festa quando o contrato dela é encontrado
async function fichaAutomatica(room, cab, x) {
  const pairs = cab.map((h, i) => [h, String(x.linha[i] ?? '').trim()]).filter(([h]) => h), nome = x.m.nome, hoje = hojeBR(); if (!nome) return;
  const acha = async () => { const { festas } = await dadosDoDia(room); const cands = festas.filter((f) => f.data >= hoje).map((f) => ({ names: [f.mae, f.crianca], endereco: f.endereco || f.bairro, quando: Docs.festaWhen(f.data.split('-').reverse().join('/'), fHM(f.inicio), fHM(f.fim)), data: new Date(f.data + 'T12:00:00'), fonte: 'contrato', quem: f.mae }));
    return Docs.findFesta(nome, cands, new Date()).match };
  let c = await acha(); if (!c && await gsCfg('contratos', room)) { await umaVez('contratos' + room, () => sincronizaForm(room, 'contratos')); c = await acha() }   // contrato que acabou de entrar
  const local = !!(c && c.endereco && c.quando);
  const f = { mae: nome, quando: local ? c.quando : '', endereco: local ? c.endereco : '', recreador: '', pairs, local }, name = cleanName(Docs.recreationFileName(f, 'xlsx'));
  const bytes = Buffer.from(await Docs.makeRecreationXlsx(f, { JSZip })), type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', obj = `${room}/${idDe('ficha', room, x.m.a)}/${name}`;
  const r = await aws.fetch(objUrl(obj), { method: 'PUT', body: bytes, headers: { 'Content-Type': type } });
  if (!r.ok) throw new Error('s3 ' + r.status);
  await postaAgente(room, local ? `📋 Ficha de ${nome} pronta, com a festa do contrato: ${c.quando}. Confira antes de mandar para o recreador.` : `📋 Ficha de ${nome} pronta, mas não achei a festa dela nos contratos: saiu sem data e endereço.`, { id: idDe('fichamsg', room, x.m.a), media: { obj, type, name, size: bytes.length }, ts: Date.now() + 1 });
}
// Uma leitura por vez de cada planilha: quem chega no meio espera a que já começou
const lendo = new Map();
const umaVez = (k, f) => { if (!lendo.has(k)) lendo.set(k, f().finally(() => lendo.delete(k))); return lendo.get(k) };
async function sincronizaTudo(room, minutos = 10) {
  const velha = (c) => c && (!c.ok || Date.now() - c.ok > minutos * 60e3);
  await Promise.all(['contratos', 'recreacao', 'logistica'].map(async (tipo) => {
    if (velha(await gsCfg(tipo, room))) await umaVez(tipo + room, () => tipo === 'logistica' ? sincronizaLogistica(room) : sincronizaForm(room, tipo)).catch((e) => console.error('sincroniza', tipo, e?.message || e));
  }));
}

async function sincronizaLogistica(room) {
  const cfg = await gsCfg('logistica', room); if (!cfg) return null;
  try {
    const L = parseLogistica(await lerPlanilha(cfg.id, ['Logística', 'Tabelas'], room)), festas = L.festas.slice(0, 300);
    await kvGrava('log:' + room, { em: Date.now(), arquivo: 'Planilha do Google' + (cfg.nome ? ' · ' + cfg.nome : ''), fonte: 'google', festas, desloc: L.desloc, regras: L.regras });
    const h = await kvLe('logh:' + room); await kvGrava('logh:' + room, { festas: Rot.historico(h?.festas || [], festas, hojeBR(), cfg.id) });   // guarda as semanas anteriores (pós-festa e hora extra)
    await gsSalva('logistica', room, { ...cfg, ok: Date.now(), erro: null });
    return { ok: true, festas: L.festas.length };
  } catch (e) {
    await gsSalva('logistica', room, { ...cfg, erro: String(e.message || e).slice(0, 200), tentou: Date.now() });
    return { ok: false, erro: String(e.message || e) };
  }
}
// A logística da semana é um arquivo novo toda semana: colar o link na conversa já troca a planilha ligada (se tiver a aba "Logística" e não for mais antiga que a atual)
async function ligaPlanilhaColada(room, texto) {
  const id = (String(texto).match(/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{20,})/) || [])[1]; if (!id) return null;
  const atual = await gsCfg('logistica', room), fala = async (t) => { await postaAgente(room, t); avisaSala(room, t); return t };
  if (atual?.id === id) { await umaVez('logistica' + room, () => sincronizaLogistica(room)); return null }
  let info, L;
  try { info = await abasDaPlanilha(id, room) } catch (e) { return /log[ií]stica|semana/i.test(texto) ? fala(`Não consegui abrir essa planilha: ${e.message}.`) : null }
  if (!info.abas.includes('Logística')) return null;
  try { L = parseLogistica(await lerPlanilha(id, ['Logística', 'Tabelas'], room)) } catch (e) { return fala(`Abri “${info.titulo}”, mas não consegui ler a aba Logística: ${e.message}.`) }
  const datas = (fs) => (fs || []).map((f) => f.data).sort(), novas = datas(L.festas), velhas = datas((await kvLe('log:' + room))?.festas), hoje = hojeBR();
  if (!novas.length) return fala(`Abri “${info.titulo}”, mas ainda não tem festa preenchida na aba Logística. Cole o link de novo quando tiver.`);
  if (novas.at(-1) < hoje && velhas.length && novas.at(-1) <= velhas.at(-1)) return null;   // semana antiga colada só para consulta
  await gsSalva('logistica', room, { id, nome: info.titulo.slice(0, 80), em: Date.now() });
  const r = await sincronizaLogistica(room); if (!r?.ok) return fala(`Não consegui ler “${info.titulo}”: ${r?.erro || 'erro'}.`);
  const pend = conferirLogistica(L).flatMap((d) => d.linhas).filter((l) => l.data >= hoje && l.alertas.length).length, dm = (i) => `${i.slice(8, 10)}/${i.slice(5, 7)}`;
  return fala(`🚚 Logística trocada para “${info.titulo}”: ${novas.length} festa${novas.length > 1 ? 's' : ''}, de ${dm(novas[0])} a ${dm(novas.at(-1))}. ${pend ? `${pend} com pendência: veja no painel do dia.` : 'Nenhuma pendência por enquanto ✓'}`);
}

// Arquivo oficial do contrato (fundo, cláusulas e dados da empresa): é o PDF da própria Le Brinquet, já guardado nesta sala.
// Fica só no armazenamento privado, nunca no código público. A conferência por sha256 garante que é exatamente o arquivo testado.
const MODELOS_CONTRATO = { df22255004bc5ad8d342126e1b094b9c348077fc57d5bdfce1270347c49129a1: 1901452, '79ddff77c898b3fac1da0e6465ff7e06a381694f17d9fa949bf98a826cff7f70': 1891520 };
async function modeloContrato(room) {
  const k = 'modelo:' + room, m = await kvLe(k), confere = (b) => { const h = createHash('sha256').update(b).digest('hex'); return MODELOS_CONTRATO[h] ? h : null };
  if (m?.obj) { const r = await aws.fetch(objUrl(m.obj)); if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); if (confere(b)) return b } }
  const { rows } = await pool.query("SELECT media FROM messages WHERE room = $1 AND media->>'size' = ANY($2) ORDER BY ts DESC LIMIT 10", [room, Object.values(MODELOS_CONTRATO).map(String)]);
  for (const { media } of rows) {
    const r = await aws.fetch(objUrl(media.obj)); if (!r.ok) continue;
    const b = Buffer.from(await r.arrayBuffer()), sha = confere(b); if (!sha) continue;
    const obj = `modelos/${room}/contrato-oficial.pdf`, p = await aws.fetch(objUrl(obj), { method: 'PUT', body: b, headers: { 'Content-Type': 'application/pdf' } });
    if (p.ok) await kvGrava(k, { obj, sha, em: Date.now() });   // cópia própria: continua valendo mesmo se a conversa for apagada
    return b;
  }
  return null;
}

/* ---------- dados do dia: contratos + logística + equipe + previsão, para o painel e o bom dia ---------- */
async function dadosDoDia(room) {
  const hoje = hojeBR(), [fest, rec, log, logh, textos, chuva, cfg] = await Promise.all([...['fest:', 'rec:', 'log:', 'logh:', 'textos:', 'chuva:'].map((k) => kvLe(k + room)), gsCfg('logistica', room)]);
  const L = log?.festas ? log : { festas: [] }, dAtual = new Set(L.festas.map((f) => f.data)), velhas = (logh?.festas || []).filter((f) => !dAtual.has(f.data));
  const linhas = [...conferirLogistica({ ...L, festas: velhas }), ...conferirLogistica(L)].flatMap((d) => d.linhas), de = Rot.soma(hoje, -10), ate = Rot.soma(hoje, 30), dentro = (f) => f.data >= de && f.data <= ate;
  const festas = Rot.juntaFestas((fest?.festas || []).filter(dentro), linhas.filter(dentro), hoje);
  const { rows } = await pool.query("SELECT body FROM messages WHERE room = $1 AND body ILIKE '%equipe le%brinquet%' ORDER BY ts ASC LIMIT 400", [room]), equipe = new Map();
  for (const r of rows) for (const p of Rot.leEquipe(r.body)) equipe.set(Docs.nameTokens(p.nome).join(' '), p);   // a mais nova vale; nada é copiado para outro lugar
  const logAte = L.festas.map((f) => f.data).sort().at(-1) || '';
  return { hoje, festas, motoristas: Rot.motoristasDas(linhas), equipe: [...equipe.values()], recreacao: rec?.respostas || [], textos: textos || {}, chuva: chuva?.por || {}, chuvaEm: chuva?.em || null, logAte, planilha: { ligada: !!cfg || !!L.festas.length, nome: cfg?.nome || L.arquivo || '', ate: logAte, velha: !!logAte && logAte < hoje, erro: cfg?.erro || null }, contratos: !!fest };
}
// Previsão de chuva no horário de cada festa dos próximos 7 dias (Open-Meteo, grátis e sem chave)
async function atualizaChuva(room, horas = 3) {
  const k = 'chuva:' + room, c = await kvLe(k); if (c && Date.now() - c.em < horas * 3600e3) return c;
  const { festas, hoje } = await dadosDoDia(room), alvo = festas.filter((f) => f.data >= hoje && f.data <= Rot.soma(hoje, 6)).map((f) => ({ f, b: Rot.bairroDe(f.bairro, f.endereco) })).filter((x) => x.b);
  const pontos = [...new Map(alvo.map((x) => [x.b.lat + ',' + x.b.lon, x.b])).values()], por = {};
  if (pontos.length) {
    const u = new URL('https://api.open-meteo.com/v1/forecast');
    for (const [a, v] of Object.entries({ latitude: pontos.map((p) => p.lat).join(','), longitude: pontos.map((p) => p.lon).join(','), hourly: 'precipitation_probability,precipitation', timezone: 'America/Sao_Paulo', forecast_days: '8' })) u.searchParams.set(a, v);
    const r = await fetch(u, { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('previsão ' + r.status);
    const j = await r.json(), T = Array.isArray(j) ? j : [j];
    for (const { f, b } of alvo) {
      const h = T[pontos.findIndex((p) => p.lat === b.lat && p.lon === b.lon)]?.hourly; if (!h) continue;
      const a = Math.max(0, Math.floor((f.inicio ?? 14 * 60) / 60) - 2), z = Math.min(23, Math.ceil((f.fim ?? (f.inicio ?? 14 * 60) + 240) / 60)), i = h.time.map((t, n) => [t, n]).filter(([t]) => t.slice(0, 10) === f.data && +t.slice(11, 13) >= a && +t.slice(11, 13) < Math.max(z, a + 1)).map(([, n]) => n);
      if (i.length) por[f.id] = { prob: Math.max(...i.map((n) => h.precipitation_probability[n] ?? 0)), mm: Math.round(i.reduce((s, n) => s + (h.precipitation[n] || 0), 0) * 10) / 10 };
    }
  }
  const v = { em: Date.now(), por }; await kvGrava(k, v); return v;
}

// Chaves VAPID: geradas uma vez e guardadas no banco (tabela kv)
let vapidP = null;
function vapid() {
  vapidP ??= (async () => {
    const get = async () => (await pool.query("SELECT v FROM kv WHERE k = 'vapid'")).rows[0]?.v;
    let v = await get();
    if (!v) {
      await pool.query("INSERT INTO kv (k, v) VALUES ('vapid', $1) ON CONFLICT (k) DO NOTHING", [JSON.stringify(webpush.generateVAPIDKeys())]);
      v = await get();
    }
    const keys = JSON.parse(v);
    webpush.setVapidDetails('mailto:porta@bernardolamin.github.io', keys.publicKey, keys.privateKey);
    return keys.publicKey;
  })().catch((e) => { vapidP = null; throw e; });
  return vapidP;
}

// Notificação push para os outros aparelhos da sala
// @menções: descobre quais aparelhos da sala são da pessoa marcada (pelo nome que o aparelho usa ao mandar mensagem ou ao ativar avisos)
const foldS = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
async function devsMarcados(room, body, fromDev) {
  const toks = [...String(body || '').matchAll(/(^|[\s(])@([\p{L}][\p{L}\p{N}_-]{1,29})/gu)].map((x) => foldS(x[2])).filter((k) => k !== 'agente');
  if (!toks.length) return new Set();
  const { rows } = await pool.query(`SELECT DISTINCT ON (dev) dev, sender FROM messages WHERE room = $1 AND dev NOT IN ('agente', $2) AND sender <> '' ORDER BY dev, ts DESC`, [room, fromDev]);
  const { rows: kn } = await pool.query("SELECT k, v FROM kv WHERE k LIKE $1", [`devname:${room}:%`]);
  const nomes = new Map(rows.map((r) => [r.dev, r.sender]));
  for (const r of kn) nomes.set(r.k.split(':').pop(), r.v);
  const out = new Set();
  for (const [dev, nome] of nomes) {
    if (dev === fromDev) continue;
    const n = foldS(nome), primeiro = n.split(/[\s·]+/)[0];
    if (toks.some((k) => k === 'todos' || k === 'todas' || n === k || primeiro === k || n.startsWith(k + ' '))) out.add(dev);
  }
  return out;
}
// Quando alguém responde a enquete, o Agente agradece e já pergunta o detalhe dos itens que fazem sentido
const ENQ_PERGUNTAS = {
  1: 'Painel com "o que mudou": quer o aviso na hora que você corrige a planilha, ou um resumo no fim do dia?',
  2: 'Confirmação da equipe: o pessoal confirmaria por um link do Porta ou prefere o WhatsApp? E com quantas horas de antecedência?',
  3: 'Lista da portaria: o condomínio pede em qual formato (PDF, foto ou texto no WhatsApp) e com quanto tempo antes?',
  4: 'Acervo em lote: você quer a lista separada por festa ou tudo junto do fim de semana?',
  5: 'Ficha e contrato: quando o formulário chega, o que você confere antes de gerar? (valor, horário, endereço…)',
  6: 'Fretes: como os motoristas te passam o frete hoje (valor, horário, placa)? Por mensagem, foto ou planilha?',
  7: 'Avisos ao longo do dia: em quais horários ajudam e em quais atrapalham?',
  8: 'Versão do PDF: prefere v1, v2… ou a hora da atualização no nome (ex.: Sábado 19-12 13h20)?',
};
async function enqueteSeguimento(room, body, sender) {
  const sim = [...body.matchAll(/^✅[^·]*·\s*(\d+)\./gm)].map((x) => Number(x[1]));
  const talvez = [...body.matchAll(/^🤔[^·]*·\s*(\d+)\./gm)].map((x) => Number(x[1]));
  const nome = (sender.split(' · ')[0] || '').trim();
  const alvo = /^(ipad|iphone|desktop|android)$/i.test(nome) || !nome ? '' : '@' + nome.split(' ')[0] + ', ';
  const foco = [...sim, ...talvez].filter((n) => ENQ_PERGUNTAS[n]).slice(0, 2);
  const texto = foco.length
    ? `${alvo ? alvo + 'obrigado' : 'Obrigado'}! 💋 Anotei tudo. Começo por ${sim.length ? 'item ' + sim.slice(0, 2).join(' e ') : 'o que ficou no talvez'}.\nPara acertar do seu jeito, me responde aqui:\n` + foco.map((n, i) => `${i + 1}) ${ENQ_PERGUNTAS[n]}`).join('\n') + '\nPode responder do seu jeito, em áudio ou texto.'
    : `${alvo ? alvo + 'obrigado' : 'Obrigado'}! Anotei. Nada marcado como "faz sentido": me conta aqui o que mais te toma tempo no dia que eu monto uma proposta nova.`;
  const id = randomUUID(), ts = Date.now() + 1500;
  await new Promise((r) => setTimeout(r, 1500));
  await pool.query('INSERT INTO messages (id, room, dev, sender, body, media, ts) VALUES ($1, $2, $3, $4, $5, NULL, $6)', [id, room, 'agente', 'Agente', texto, ts]);
  const marcados = await devsMarcados(room, texto, 'agente');
  if (marcados.size) await pushToRoom(room, 'agente', { title: '📣 Agente mencionou você', body: texto.slice(0, 140), room, tag: 'porta-menc-' + id, mencao: true }, marcados);
  await pushToRoom(room, 'agente', { title: 'Agente', body: texto.slice(0, 140), room, tag: 'porta-' + room }, null, marcados);
}
async function pushToRoom(room, fromDev, payload, soDevs = null, excetoDevs = null) {
  await vapid();
  let { rows } = await pool.query('SELECT endpoint, sub, dev FROM push_subs WHERE room = $1 AND dev <> $2', [room, fromDev]);
  if (soDevs) rows = rows.filter((r) => soDevs.has(r.dev));
  if (excetoDevs) rows = rows.filter((r) => !excetoDevs.has(r.dev));
  // Notificação diz de qual sala vem (ex.: "Finanças · Agente", "Le Brinquet · Bernardo")
  try {
    let nomeSala = /^fin-/.test(room) ? 'Finanças' : '';
    const { rows: rn } = await pool.query('SELECT v FROM kv WHERE k = $1', ['nome-sala:' + room]);
    if (rn[0]) nomeSala = String(rn[0].v).slice(0, 40);
    if (nomeSala && payload && payload.title && !String(payload.title).startsWith(nomeSala)) payload = { ...payload, title: nomeSala + ' · ' + payload.title };
  } catch {}
  await Promise.all(rows.map(async (r) => {
    try { await webpush.sendNotification(r.sub, JSON.stringify(payload), { TTL: 3600, urgency: 'high' }); }
    catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await pool.query('DELETE FROM push_subs WHERE endpoint = $1', [r.endpoint]);
      else console.error('push', e.statusCode, e.body);
    }
  }));
}

const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://bernardolamin.github.io').split(',');
const MAX_FILE = 100 * 1024 * 1024;
const MAX_BIG = 1024 * 1024 * 1024; // envio em pedaços: até 1 GB

const ROOM_RE = /^[a-z0-9-]{3,40}$/;
const KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;

function cors(req) {
  const o = req.headers.get('origin');
  const h = { 'Vary': 'Origin' };
  if (o && (ORIGINS.includes(o) || ORIGINS.includes('*'))) {
    h['Access-Control-Allow-Origin'] = o;
    h['Access-Control-Allow-Methods'] = 'GET,POST,OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type, X-Room, X-Key, X-Name, X-Obj, X-Upload, X-Part';
    h['Access-Control-Expose-Headers'] = 'ETag';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}
const json = (req, body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });

const hash = (room, key) => createHash('sha256').update(room + ':' + key).digest('hex');
const eq = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Verifica a chave da sala. create=true cria a sala se ainda não existir (primeiro acesso define a chave).
async function auth(room, key, create = false) {
  if (!ROOM_RE.test(room || '') || !KEY_RE.test(key || '')) return false;
  const h = hash(room, key);
  if (create) await pool.query('INSERT INTO rooms (id, key_hash) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [room, h]);
  const { rows } = await pool.query('SELECT key_hash FROM rooms WHERE id = $1', [room]);
  return rows.length > 0 && eq(rows[0].key_hash, h);
}

const liveQuery = (room) =>
  rawSql(`SELECT id, dev, sender, body, media, ts FROM messages WHERE room = $1 ORDER BY ts DESC LIMIT 300`, [room]);

const presenceQuery = (room) =>
  rawSql(`SELECT dev, name, seen FROM presence WHERE room = $1`, [room]);

const objUrl = (obj) => `${S3}/${BUCKET}/${obj.split('/').map(encodeURIComponent).join('/')}`;
async function presign(obj, method, seconds, headers = {}) {
  const u = new URL(objUrl(obj));
  u.searchParams.set('X-Amz-Expires', String(seconds));
  const signed = await aws.sign(new Request(u, { method, headers }), { aws: { signQuery: true } });
  return signed.url;
}
const cleanName = (n) => String(n || 'arquivo').normalize('NFKD').replace(/[^\w.\- ]+/g, '').trim().slice(0, 100) || 'arquivo';

async function handle(req) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });

  if (req.method === 'GET' && path === '/') return json(req, { ok: true, app: 'porta', api: 'cfg-6' });
  // Bom dia das 6h: chamado pelo gatilho agendado do Neon (ou manualmente por quem tem a chave da sala, para testar)
  if (req.method === 'POST' && path === '/bomdia') {
    const trig = await parseTriggerDelivery(req.clone());
    let body = {}; try { body = await req.json(); } catch {}
    let salas;
    if (trig.ok) salas = (process.env.BOMDIA_ROOMS || 'p-knajxi').split(',').map((x) => x.trim()).filter(Boolean);
    else if (body.room && (await auth(body.room, body.key))) salas = [body.room];
    else return json(req, { error: 'não autorizado' }, 403);
    const out = [];
    for (const sala of salas) out.push(await bomDia(sala, { enviar: trig.ok || body.enviar === true, forcar: body.forcar === true }));
    return json(req, { ok: true, salas: out });
  }

  // Leitura das planilhas a cada meia hora (gatilho do Neon): a resposta nova chega na sala mesmo com a Porta fechada em todos os aparelhos
  if (req.method === 'POST' && path === '/sincroniza') {
    const trig = await parseTriggerDelivery(req.clone()); if (!trig.ok) return json(req, { error: 'não autorizado' }, 403);
    const out = [];
    for (const sala of (process.env.BOMDIA_ROOMS || 'p-knajxi').split(',').map((x) => x.trim()).filter(Boolean)) {
      await sincronizaTudo(sala, 5); await atualizaChuva(sala).catch((e) => console.error('chuva', e?.message || e));
      const st = {}; for (const t of ['contratos', 'recreacao', 'logistica']) { const c = await gsCfg(t, sala); st[t] = c ? (c.erro || 'ok') : 'não ligada' } out.push({ sala, ...st });
    }
    console.log('sincroniza', JSON.stringify(out));
    return json(req, { ok: true, salas: out });
  }

  // Resumo diário de vencimentos da sala Finanças (8h). Gatilho só envia para as salas em FIN_DIARIO_ROOMS; vazio = não envia nada.
  if (req.method === 'POST' && path === '/financas-diario') {
    const trig = await parseTriggerDelivery(req.clone());
    let body = {}; try { body = await req.json(); } catch {}
    let salas;
    if (trig.ok) salas = (process.env.FIN_DIARIO_ROOMS || '').split(',').map((x) => x.trim()).filter((x) => /^fin-/.test(x));
    else if (body.room && /^fin-/.test(body.room) && (await auth(body.room, body.key))) salas = [body.room];
    else return json(req, { error: 'não autorizado' }, 403);
    const out = [];
    for (const sala of salas) out.push(await financasDiario(sala, { enviar: trig.ok || body.enviar === true, forcar: body.forcar === true }));
    return json(req, { ok: true, salas: out });
  }

  // Volta do Trello (token no '#', mandado pela própria página com o estado assinado)
  if (path === '/oauth/trello') return trelloVolta(req, url);

  // Volta do Google depois que a Maria autoriza (estado assinado: sala.instante.assinatura)
  if (req.method === 'GET' && path === '/oauth/google') {
    const [sala, ts, sig] = String(url.searchParams.get('state') || '').split('.');
    if (!sala || !sig || assina(sala + '.' + ts) !== sig || Date.now() - Number(ts) > 15 * 60e3) return pagina('Link vencido', 'Volte ao Porta e toque em "Conectar minha conta Google" de novo.');
    if (url.searchParams.get('error')) return pagina('Conexão cancelada', 'Nada foi conectado. Pode fechar esta aba e voltar ao Porta.');
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code: url.searchParams.get('code') || '', client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: G_REDIRECT(), grant_type: 'authorization_code' }) });
    const j = await r.json().catch(() => ({}));
    if (!j.refresh_token) return pagina('Não deu certo', 'O Google não devolveu o acesso (' + String(j.error_description || j.error || 'sem token') + '). Tente de novo pelo Porta.');
    let email = ''; try { email = JSON.parse(Buffer.from(String(j.id_token).split('.')[1], 'base64url').toString()).email || '' } catch {}
    await pool.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', ['gu:' + sala, JSON.stringify({ rt: cifra(j.refresh_token), email, em: Date.now() })]);
    uTok.set(sala, { t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 });
    return pagina('Conta conectada ✓', `${email ? email + ' está' : 'Sua conta está'} conectada ao Porta só para <b>ler</b> planilhas. Pode fechar esta aba e voltar ao Porta.`);
  }

  if (req.method === 'GET' && path === '/vapid') return json(req, { publicKey: await vapid() });

  // Mídia: /f?r=sala&k=chave&o=objeto -> redireciona para URL assinada
  if (req.method === 'GET' && path === '/f') {
    const r = url.searchParams.get('r'), k = url.searchParams.get('k'), o = url.searchParams.get('o') || '';
    if (!o.startsWith(r + '/') || o.includes('..') || !(await auth(r, k))) return new Response('não autorizado', { status: 403 });
    // raw=1: entrega o próprio arquivo (com CORS) para a página abrir, ex.: descompactar ZIP
    if (url.searchParams.get('raw') === '1') {
      const r = await aws.fetch(objUrl(o));
      if (!r.ok) return new Response('não encontrado', { status: 404, headers: cors(req) });
      const buf = await r.arrayBuffer();
      return new Response(buf, { status: 200, headers: { ...cors(req), 'Content-Type': r.headers.get('content-type') || 'application/octet-stream', 'Cache-Control': 'private, max-age=3600' } });
    }
    const dl = url.searchParams.get('d') === '1';
    const name = o.split('/').pop();
    const isText = /\.(txt|csv|json|md|log|xml|html?|ini|yml|yaml)$/i.test(name);
    // Baixar e textos: a própria API entrega o arquivo (nome com espaço/acento funciona; texto em UTF-8)
    if (dl || isText) {
      const r = await aws.fetch(objUrl(o));
      if (!r.ok) return new Response('arquivo não encontrado', { status: 404 });
      let type = r.headers.get('content-type') || 'application/octet-stream';
      if (/^text\/|json|xml/i.test(type) && !/charset/i.test(type)) type += '; charset=utf-8';
      const ascii = name.normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/["\\]/g, '') || 'arquivo';
      const h = { 'Content-Type': type, 'Content-Disposition': `${dl ? 'attachment' : 'inline'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`, 'Cache-Control': 'private, max-age=600', ...cors(req) };
      if (r.headers.get('content-length')) h['Content-Length'] = r.headers.get('content-length');
      return new Response(r.body, { status: 200, headers: h });
    }
    // Fotos, vídeos, áudio: redireciona para o link assinado (permite avançar o vídeo)
    const target = await presign(o, 'GET', 3600);
    return new Response(null, { status: 302, headers: { Location: target, 'Cache-Control': 'private, max-age=600' } });
  }

  if (req.method !== 'POST') return json(req, { error: 'método' }, 405);

  // Upload: corpo = bytes do arquivo; sala/chave/nome nos cabeçalhos
  // Envio em pedaços (S3 multipart) para arquivos grandes
  if (path === '/mp/part') {
    const room = req.headers.get('x-room'), key = req.headers.get('x-key');
    if (!(await auth(room, key))) return json(req, { error: 'não autorizado' }, 403);
    const obj = req.headers.get('x-obj') || '', uploadId = req.headers.get('x-upload') || '', n = Number(req.headers.get('x-part'));
    if (!obj.startsWith(room + '/') || obj.includes('..') || !uploadId || !(n >= 1 && n <= 10000)) return json(req, { error: 'parte inválida' }, 400);
    const buf = Buffer.from(await req.arrayBuffer());
    const u = new URL(objUrl(obj)); u.searchParams.set('partNumber', String(n)); u.searchParams.set('uploadId', uploadId);
    const r = await aws.fetch(u.toString(), { method: 'PUT', body: buf });
    if (!r.ok) { console.error('s3 part', r.status, await r.text().catch(() => '')); return json(req, { error: 'falha no armazenamento' }, 502); }
    return json(req, { etag: r.headers.get('etag') });
  }

  if (path === '/put') {
    const room = req.headers.get('x-room'), key = req.headers.get('x-key');
    if (!(await auth(room, key))) return json(req, { error: 'não autorizado' }, 403);
    const len = Number(req.headers.get('content-length') || 0);
    if (len > MAX_FILE) return json(req, { error: 'arquivo acima do limite' }, 413);
    const type = (req.headers.get('content-type') || 'application/octet-stream').slice(0, 100);
    const name = cleanName(decodeURIComponent(req.headers.get('x-name') || 'arquivo'));
    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length > MAX_FILE) return json(req, { error: 'arquivo acima do limite' }, 413);
    const obj = `${room}/${randomUUID()}/${name}`;
    const r = await aws.fetch(objUrl(obj), { method: 'PUT', body: buf, headers: { 'Content-Type': type } });
    if (!r.ok) { console.error('s3 put', r.status, await r.text().catch(() => '')); return json(req, { error: 'falha no armazenamento' }, 502); }
    return json(req, { obj, type, name, size: buf.length });
  }

  let b;
  try { b = await req.json(); } catch { return json(req, { error: 'json' }, 400); }
  const { room, key } = b || {};

  // Tela Finanças: só a sala Finanças do casal. Com FINANCAS_DB_URL (só leitura) e atualizar=true, lê o resumo ao vivo; senão, devolve o último resumo guardado.
  if (path === '/financas') {
    if (room !== 'fin-5x22bf' || !(await auth(room, key))) return json(req, { error: 'sala sem finanças' }, 403);
    let resumo = null, aoVivo = false;
    if (process.env.FINANCAS_DB_URL && b.atualizar) {
      try {
        globalThis.__finPool ||= new pg.Pool({ connectionString: process.env.FINANCAS_DB_URL, max: 2 });
        const { rows } = await globalThis.__finPool.query('SELECT financas.resumo_porta() AS r');
        resumo = rows[0].r; resumo.lido_em = Date.now(); aoVivo = true;
        await pool.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', ['financas-resumo:' + room, JSON.stringify(resumo)]);
      } catch (e) { console.error('financas', e.message); }
    }
    if (!resumo) { const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', ['financas-resumo:' + room]); resumo = rows[0] ? JSON.parse(rows[0].v) : null; }
    return json(req, { resumo, ao_vivo: aoVivo, pode_atualizar: !!process.env.FINANCAS_DB_URL });
  }

  if (path === '/join') {
    if (!(await auth(room, key, true))) return json(req, { error: 'chave inválida para esta sala' }, 403);
    const [sealed, presence] = await Promise.all([realtime.seal({ query: liveQuery(room) }), realtime.seal({ query: presenceQuery(room) })]);
    // Salas ligadas: quem entra nesta sala recebe também estas salas na lista de conversas (ex.: Finanças)
    let salas = [];
    try {
      const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', ['salas-ligadas:' + room]);
      const lista = rows[0] ? JSON.parse(rows[0].v) : [];
      if (Array.isArray(lista)) salas = lista.filter((x) => x && ROOM_RE.test(x.r || '') && KEY_RE.test(x.k || '')).map((x) => ({ r: x.r, k: x.k, label: String(x.label || '').slice(0, 40) })).slice(0, 10);
    } catch {}
    // Nome da sala guardado no servidor (vale para quem ainda está com o nome padrão "Sala …")
    let nome = '';
    try {
      const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', ['nome-sala:' + room]);
      nome = rows[0] ? String(rows[0].v).slice(0, 40) : '';
    } catch {}
    return json(req, { sealed, presence, realtimeUrl: process.env.NEON_REALTIME_URL, salas, nome });
  }

  if (!(await auth(room, key))) return json(req, { error: 'não autorizado' }, 403);

  // Presença: quem está com a sala aberta
  if (path === '/ping') {
    const dev = String(b.dev || '').slice(0, 40);
    if (!dev) return json(req, { error: 'dev' }, 400);
    if (b.away) await pool.query('DELETE FROM presence WHERE room = $1 AND dev = $2', [room, dev]);
    else await pool.query(
      `INSERT INTO presence (room, dev, name, seen) VALUES ($1,$2,$3,$4)
       ON CONFLICT (room, dev) DO UPDATE SET name = EXCLUDED.name, seen = EXCLUDED.seen`,
      [room, dev, String(b.name || '').slice(0, 40), Date.now()]);
    await pool.query('DELETE FROM presence WHERE room = $1 AND seen < $2', [room, Date.now() - 6 * 3600e3]);
    return json(req, { ok: true, now: Date.now() });
  }

  if (path === '/mp/start') {
    const size = Number(b.size) || 0;
    if (size > MAX_BIG) return json(req, { error: 'arquivo acima de 1 GB' }, 413);
    const type = String(b.type || 'application/octet-stream').slice(0, 100);
    const obj = `${room}/${randomUUID()}/${cleanName(b.name)}`;
    const u = new URL(objUrl(obj)); u.searchParams.set('uploads', '');
    const r = await aws.fetch(u.toString(), { method: 'POST', headers: { 'Content-Type': type } });
    const x = await r.text();
    const uploadId = (x.match(/<UploadId>([^<]+)<\/UploadId>/) || [])[1];
    if (!r.ok || !uploadId) { console.error('s3 mp start', r.status, x.slice(0, 300)); return json(req, { error: 'falha no armazenamento' }, 502); }
    return json(req, { obj, uploadId, type, name: cleanName(b.name) });
  }
  if (path === '/mp/done') {
    const obj = String(b.obj || ''), uploadId = String(b.uploadId || '');
    if (!obj.startsWith(room + '/') || obj.includes('..') || !Array.isArray(b.parts) || !b.parts.length) return json(req, { error: 'inválido' }, 400);
    const esc = (v) => String(v).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
    const xml = '<CompleteMultipartUpload>' + b.parts.sort((a, c) => a.n - c.n).map((p) => `<Part><PartNumber>${Number(p.n)}</PartNumber><ETag>${esc(p.etag)}</ETag></Part>`).join('') + '</CompleteMultipartUpload>';
    const u = new URL(objUrl(obj)); u.searchParams.set('uploadId', uploadId);
    const r = await aws.fetch(u.toString(), { method: 'POST', body: xml, headers: { 'Content-Type': 'application/xml' } });
    const x = await r.text();
    if (!r.ok || /<Error>/.test(x)) { console.error('s3 mp done', r.status, x.slice(0, 300)); return json(req, { error: 'falha ao juntar o arquivo' }, 502); }
    return json(req, { ok: true, obj });
  }
  if (path === '/mp/abort') {
    const obj = String(b.obj || '');
    if (obj.startsWith(room + '/') && b.uploadId) { const u = new URL(objUrl(obj)); u.searchParams.set('uploadId', String(b.uploadId)); await aws.fetch(u.toString(), { method: 'DELETE' }).catch(() => {}); }
    return json(req, { ok: true });
  }

  // Dados da empresa (contratada e banco) para os documentos — guardados só no banco
  if (path === '/cfg') {
    const { rows } = await pool.query("SELECT v FROM kv WHERE k = 'lb:cfg'");
    return json(req, { cfg: rows[0] ? JSON.parse(rows[0].v) : {} });
  }

  // Leitura de print com IA: a chave do Google fica só na variável GEMINI_API_KEY da Function (nunca vai para o app).
  if (path === '/ia') {
    const KEY = process.env.GEMINI_API_KEY;
    if (!KEY) return json(req, { error: 'sem-chave' }, 503);
    const img = String(b.image || ''), mime = String(b.mime || 'image/png'), prompt = String(b.prompt || '').slice(0, 12000);
    if (!img || img.length > 7_000_000 || !/^image\/(png|jpe?g|webp|heic|heif)$/.test(mime)) return json(req, { error: 'imagem inválida ou grande demais' }, 400);
    // limite por sala: 60 leituras por dia (protege a cota grátis)
    const day = new Date().toISOString().slice(0, 10), lk = `ia:${room}:${day}`;
    const { rows } = await pool.query("INSERT INTO kv (k, v) VALUES ($1, '1') ON CONFLICT (k) DO UPDATE SET v = (kv.v::int + 1)::text RETURNING v", [lk]);
    if (Number(rows[0].v) > 60) return json(req, { error: 'limite de leituras de hoje atingido' }, 429);
    let last = '';
    for (const model of ['gemini-3.5-flash', 'gemini-4-hydrogen', 'gemini-flash-latest', 'gemini-2.5-flash']) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: img } }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) return json(req, { text: j.candidates?.[0]?.content?.parts?.map((x) => x.text || '').join('') || '{}', model });
      last = j.error?.message || 'erro ' + r.status;
      if (r.status === 401 || r.status === 403 || (r.status === 400 && /api key/i.test(last))) break;
    }
    console.error('ia', last);
    return json(req, { error: 'a IA não respondeu: ' + last.slice(0, 160) }, 502);
  }

  // Logística da semana guardada na sala (o painel "Hoje" e o bom dia leem daqui)
  if (path === '/log') {
    if (Array.isArray(b.festas)) {
      const val = JSON.stringify({ em: Date.now(), arquivo: String(b.arquivo || '').slice(0, 120), festas: b.festas.slice(0, 300), desloc: b.desloc || {}, regras: b.regras && typeof b.regras === 'object' ? b.regras : null });
      if (val.length > 400000) return json(req, { error: 'logística grande demais' }, 400);
      await pool.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', ['log:' + room, val]);
      const h = await kvLe('logh:' + room); await kvGrava('logh:' + room, { festas: Rot.historico(h?.festas || [], b.festas.slice(0, 300).filter((f) => /^\d{4}-\d{2}-\d{2}$/.test(f?.data || '')), hojeBR()) });
      return json(req, { ok: true });
    }
    // ligada ao Google: atualiza sozinha se a última leitura tem mais de 10 minutos.
    // fresh: quem abre a Logística ou gera o PDF quer o que está na planilha AGORA (relê se a última leitura passou de 15 s)
    const lg = b.fresh ? await gsCfg('logistica', room) : null;
    if (lg && (!lg.ok || Date.now() - lg.ok > 15e3)) await umaVez('logistica' + room, () => sincronizaLogistica(room));
    else await sincronizaTudo(room, 3);
    const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', ['log:' + room]);
    return json(req, rows[0] ? JSON.parse(rows[0].v) : { festas: [] });
  }

  // Painel Hoje: festas dos contratos e da logística juntas, equipe, previsão e textos, para montar as mensagens prontas
  if (path === '/dia') {
    await sincronizaTudo(room, 10);
    await Promise.race([atualizaChuva(room, 6), new Promise((ok) => setTimeout(ok, 4000))]).catch((e) => console.error('chuva', e?.message || e));
    return json(req, await dadosDoDia(room));
  }
  // Arquivo oficial do contrato, usado como fundo de todo contrato gerado
  if (path === '/modelo') {
    const pdf = await modeloContrato(room); if (!pdf) return json(req, { error: 'falta o PDF oficial do contrato nesta conversa. Mande aqui o arquivo do modelo' }, 404);
    return new Response(pdf, { headers: { ...cors(req), 'content-type': 'application/pdf', 'cache-control': 'no-store' } });
  }
  // Textos das mensagens prontas que a Maria trocou (vazio ou igual ao original = volta ao original)
  if (path === '/textos') {
    const chave = String(b.chave || ''), k = 'textos:' + room; if (!Object.hasOwn(Rot.TEXTOS, chave)) return json(req, { error: 'texto desconhecido' }, 400);
    const T = (await kvLe(k)) || {}, novo = String(b.texto ?? '').slice(0, 4000).trim();
    if (!novo || novo === Rot.TEXTOS[chave].trim()) delete T[chave]; else T[chave] = novo;
    await kvGrava(k, T); return json(req, { ok: true, textos: T });
  }

  // Conectar a conta Google da Maria (OAuth)
  if (path === '/gauth') {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return json(req, { error: 'a conexão com Google ainda não foi configurada no servidor' }, 503);
    if (b.desconectar) {
      const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', ['gu:' + room]);
      if (rows[0]) { try { await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(decifra(JSON.parse(rows[0].v).rt)), { method: 'POST' }) } catch {} }
      await pool.query('DELETE FROM kv WHERE k = $1', ['gu:' + room]); uTok.delete(room);
      return json(req, { ok: true, conectada: false });
    }
    if (b.iniciar) {
      const ts = String(Date.now()), state = `${room}.${ts}.${assina(room + '.' + ts)}`;
      const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      for (const [k, v] of Object.entries({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: G_REDIRECT(), response_type: 'code', scope: 'openid email https://www.googleapis.com/auth/spreadsheets.readonly', access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state })) u.searchParams.set(k, v);
      return json(req, { url: u.toString() });
    }
    const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', ['gu:' + room]);
    return json(req, { conectada: !!rows[0], email: rows[0] ? JSON.parse(rows[0].v).email : null });
  }

  // Planilhas do Google ligadas à sala (logística, acervo, contratos, recreação)
  if (path === '/gsheet') {
    const tipo = TIPOS_GS[b.tipo] ? b.tipo : 'logistica';
    if (b.desconectar) {   // sai a ligação e as cópias tiradas dessa planilha
      await pool.query('DELETE FROM kv WHERE k = ANY($1)', [[gsKey(tipo, room), ...(tipo === 'contratos' ? ['fest:' + room, 'vistos:contratos:' + room] : tipo === 'recreacao' ? ['rec:' + room, 'vistos:recreacao:' + room] : [])]]);
      return json(req, { ok: true });
    }
    if (typeof b.link === 'string') {
      const id = (b.link.match(/\/d\/([a-zA-Z0-9_-]{20,})/) || b.link.match(/^([a-zA-Z0-9_-]{30,})$/) || [])[1];
      if (!id) return json(req, { error: 'link de planilha inválido' }, 400);
      let titulo = ''; try { titulo = (await abasDaPlanilha(id, room)).titulo } catch (e) { return json(req, { error: String(e.message || e) }, 400) }
      await gsSalva(tipo, room, { id, nome: titulo.slice(0, 80), em: Date.now() });
      const r = tipo === 'logistica' ? await sincronizaLogistica(room) : tipo === 'acervo' ? { ok: true } : await sincronizaForm(room, tipo, { primeira: true });
      return json(req, { ...r, nome: titulo, error: r.ok ? undefined : r.erro }, r.ok ? 200 : 502);
    }
    if (b.sync) {
      const r = tipo === 'logistica' ? await sincronizaLogistica(room) : tipo === 'acervo' ? { ok: true } : await sincronizaForm(room, tipo);
      if (!r) return json(req, { error: 'nenhuma planilha conectada' }, 400);
      return json(req, { ...r, error: r.ok ? undefined : r.erro }, r.ok ? 200 : 502);
    }
    const out = {};
    for (const t of Object.keys(TIPOS_GS)) { const c = await gsCfg(t, room); out[t] = c ? { conectado: true, nome: c.nome || '', ok: c.ok || null, erro: c.erro || null, total: c.total ?? null, link: `https://docs.google.com/spreadsheets/d/${c.id}` } : { conectado: false } }
    return json(req, { ...out.logistica, planilhas: out, tipos: TIPOS_GS, robo: robo() });
  }

  // Acervo direto da planilha do Google (mesmo formato do Excel "Acervo LB")
  if (path === '/gdados') {
    const c = await gsCfg('acervo', room); if (!c) return json(req, { error: 'conecte a planilha do Acervo em Contas e planilhas' }, 400);
    try {
      const desde = /^\d{4}-\d{2}-\d{2}$/.test(b.desde || '') ? b.desde : '';
      const res = await lerFaixas(c.id, ABAS_ACERVO.map((a) => `'${a}'!A1:Z3000`), room);
      const S = {}; ABAS_ACERVO.forEach((a, i) => { S[a] = res[i] });
      const D = parseAcervo(S, desde);
      await gsSalva('acervo', room, { ...c, ok: Date.now(), erro: null, total: D.reservas.length });
      return json(req, D);
    } catch (e) { await gsSalva('acervo', room, { ...c, erro: String(e.message || e).slice(0, 200) }); return json(req, { error: String(e.message || e) }, 502) }
  }

  // Contratos: as respostas do formulário "Dados para contrato", da mais nova para a mais antiga, para escolher a mãe e gerar o contrato
  if (path === '/contratos') {
    const c = await gsCfg('contratos', room); if (!c) return json(req, { error: 'conecte a planilha Dados para contrato em Contas e planilhas' }, 400);
    try {
      const { cab, linhas } = await lerRespostas(c, room), limpa = (v) => String(v ?? '').replace(/[\t\n\r]+/g, ' ').trim();
      return json(req, { cab, rows: linhas.map((l) => cab.map((_, i) => limpa(l[i]))).reverse().slice(0, 400), total: linhas.length });
    } catch (e) { return json(req, { error: String(e.message || e) }, 502) }
  }

  // Rotina do dia (cards do Trello marcados como feitos), por data
  if (path === '/rotina') {
    const dia = /^\d{4}-\d{2}-\d{2}$/.test(b.dia || '') ? b.dia : new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), k = `rotina:${room}:${dia}`;
    if (typeof b.id === 'string') {
      const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', [k]);
      const feitos = new Set(rows[0] ? JSON.parse(rows[0].v) : []);
      if (b.feito) feitos.add(b.id.slice(0, 60)); else feitos.delete(b.id);
      await pool.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', [k, JSON.stringify([...feitos])]);
      return json(req, { ok: true, feitos: [...feitos] });
    }
    const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', [k]);
    return json(req, { feitos: rows[0] ? JSON.parse(rows[0].v) : [] });
  }

  // Feedback da Maria sobre o que a Porta gerou (👍/👎 + o que estava errado)
  if (path === '/fb') {
    const item = { t: Date.now(), tipo: String(b.tipo || '').slice(0, 40), nome: String(b.nome || '').slice(0, 120), ok: b.ok === true, nota: String(b.nota || '').slice(0, 1000) };
    await pool.query("INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = (CASE WHEN jsonb_array_length(kv.v::jsonb) > 500 THEN (kv.v::jsonb - 0) ELSE kv.v::jsonb END || EXCLUDED.v::jsonb)::text", ['fb:' + room, JSON.stringify([item])]);
    return json(req, { ok: true });
  }

  // Respostas prontas da sala (lista editável)
  if (path === '/snips') {
    const k = 'snips:' + room;
    if (Array.isArray(b.set)) {
      const list = b.set.slice(0, 200).map((x) => ({ t: String(x.t || '').slice(0, 80), b: String(x.b || '').slice(0, 4000) })).filter((x) => x.b);
      await pool.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', [k, JSON.stringify(list)]);
      return json(req, { ok: true, list });
    }
    const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', [k]);
    return json(req, { list: rows[0] ? JSON.parse(rows[0].v) : null });
  }

  if (path === '/subscribe') {
    const sub = b.sub, dev = String(b.dev || '').slice(0, 40);
    if (dev && typeof b.name === 'string' && b.name.trim()) await pool.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', [`devname:${room}:${dev}`, b.name.trim().slice(0, 40)]);
    if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth || !dev) return json(req, { error: 'assinatura inválida' }, 400);
    await pool.query(
      `INSERT INTO push_subs (endpoint, room, dev, sub, created_at) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (endpoint, room) DO UPDATE SET dev = EXCLUDED.dev, sub = EXCLUDED.sub`,
      [sub.endpoint, room, dev, { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, Date.now()]);
    return json(req, { ok: true });
  }
  if (path === '/unsubscribe') {
    await pool.query('DELETE FROM push_subs WHERE room = $1 AND (endpoint = $2 OR dev = $3)', [room, String(b.endpoint || ''), String(b.dev || '')]);
    return json(req, { ok: true });
  }

  if (path === '/trello') return trelloRota(req, room, b);

  if (path === '/send') {
    const id = /^[0-9a-f-]{36}$/.test(b.id || '') ? b.id : randomUUID();
    const body = String(b.body || '').slice(0, 8000);
    let media = null;
    if (b.media && typeof b.media === 'object') {
      const o = String(b.media.obj || '');
      if (!o.startsWith(room + '/') || o.includes('..')) return json(req, { error: 'mídia inválida' }, 400);
      media = { obj: o, type: String(b.media.type || '').slice(0, 100), name: cleanName(b.media.name), size: Number(b.media.size) || 0 };
    }
    if (!body && !media) return json(req, { error: 'vazio' }, 400);
    await pool.query(
      'INSERT INTO messages (id, room, dev, sender, body, media, ts) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING',
      [id, room, String(b.dev || '').slice(0, 40), String(b.sender || '').slice(0, 40), body, media, Date.now()]
    );
    const preview = media ? (body ? '📎 ' + body.slice(0, 120) : '📎 ' + media.name) : (body.includes('\t') ? '📊 Tabela' : body.slice(0, 140));
    const fromDev = String(b.dev || ''), quem = String(b.sender || 'Porta').slice(0, 40);
    if (b.sender && fromDev) pool.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', [`devname:${room}:${fromDev}`, quem]).catch(() => {});
    (async () => {
      const marcados = body ? await devsMarcados(room, body, fromDev) : new Set();
      const limpo = preview.replace(/⟦enquete:[^⟧]*⟧/g, '').trim();
      if (marcados.size) await pushToRoom(room, fromDev, { title: `📣 ${quem.split(' · ')[0]} mencionou você`, body: limpo, room, tag: 'porta-menc-' + id, mencao: true }, marcados);
      await pushToRoom(room, fromDev, { title: quem, body: limpo, room, tag: 'porta-' + room }, null, marcados);
    })().catch((e) => console.error(e));
    if (body.startsWith('Respostas da enquete ')) enqueteSeguimento(room, body, String(b.sender || '')).catch((e) => console.error('enquete', e));
    if (body) agenteResponde(room, body, String(b.dev || ''), String(b.sender || '')).catch((e) => console.error('agente', e));
    if (body.includes('docs.google.com/spreadsheets') && !/^fin-/.test(room)) ligaPlanilhaColada(room, body).catch((e) => console.error('planilha colada', e?.message || e));
    return json(req, { ok: true, id });
  }

  if (path === '/del') {
    const { rows } = await pool.query('DELETE FROM messages WHERE id = $1 AND room = $2 RETURNING media', [b.id, room]);
    const m = rows[0]?.media;
    if (m?.obj) await aws.fetch(objUrl(m.obj), { method: 'DELETE' }).catch(() => {});
    return json(req, { ok: true });
  }

  if (path === '/clear') {
    const { rows } = await pool.query('DELETE FROM messages WHERE room = $1 RETURNING media', [room]);
    await Promise.all(rows.filter((r) => r.media?.obj).map((r) => aws.fetch(objUrl(r.media.obj), { method: 'DELETE' }).catch(() => {})));
    return json(req, { ok: true, removed: rows.length });
  }

  return json(req, { error: 'rota' }, 404);
}


/* ---------- Bom dia das 6h ---------- */
const DIAS_TRELLO = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'];
const DIAS_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const BOM_DIA = [
  'Bom dia, Maria ✨ Mais um dia para fazer a agenda inteira andar no salto.',
  'Bom dia ☕ Lista na mão, brilho no olhar: hoje é seu.',
  'Bom dia, Maria 💛 Quem organiza as festas dos outros merece um dia leve.',
  'Bom dia ✨ Tudo o que importa hoje está aqui embaixo, em ordem.',
  'Bom dia, Maria 🎀 Café, foco e um pouquinho de glamour.',
];
const PERGUNTAS = [
  'Por que a logística fecha na terça e só vai para o grupo na quinta?',
  'O que acontece quando a mãe não responde o pré-festa até 3 dias antes da festa?',
  'Como você decide qual motorista vai em cada festa? Tem preferência para Niterói ou Serra?',
  'Quando a mãe escolhe um brinquedo que já está reservado em outra festa, o que você faz?',
  'Por que o pagamento é cobrado em três dias diferentes (quarta, quinta e sexta)?',
  'Em que momento a reserva vira contrato, e quem decide os valores e o frete?',
  'Quais festas precisam de lona e quem avisa o depósito?',
  'O que mais te toma tempo na semana e você gostaria que sumisse?',
  'Quando entra uma monitora novata, o que muda na preparação da festa?',
  'O que você faz com as respostas do pós-festa da equipe?',
  'Como você sabe que uma festa está 100% pronta?',
  'Qual informação você mais procura no WhatsApp e demora para achar?',
];
const foldN = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const primeiro = (s) => foldN(s).split(/\s+/).filter((w) => w.length > 2)[0] || '';
// Trello no Painel do dia: quem tem acesso ao quadro toca em "Conectar Trello" e autoriza com a própria conta.
// O servidor precisa só da chave pública da API em TRELLO_KEY; o token de cada sala fica cifrado no banco (kv 'tr:'+sala).
const TR_VOLTA = () => (process.env.PUBLIC_URL || 'https://br-curly-haze-bcx55vqy-porta.compute.c-16.us-east-1.aws.neon.tech') + '/oauth/trello';
async function trelloToken(room) {
  if (room) {
    const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', ['tr:' + room]);
    if (rows[0]) { try { return decifra(JSON.parse(rows[0].v).t) } catch (e) { console.error('trello token', e) } }
  }
  return process.env.TRELLO_TOKEN || null;
}
async function trelloLe(hoje, room) {
  const K = process.env.TRELLO_KEY, B = process.env.TRELLO_BOARD || 'ZNyF9CDX';
  const T = K ? await trelloToken(room) : null;
  if (!K || !T) return null;
  const r = await fetch(`https://api.trello.com/1/boards/${encodeURIComponent(B)}/lists?cards=open&card_fields=name,due,dueComplete,shortUrl&filter=open&key=${encodeURIComponent(K)}&token=${encodeURIComponent(T)}`);
  if (!r.ok) return { erro: r.status === 401 ? 'a conexão com o Trello expirou ou foi removida: conecte de novo' : r.status === 404 ? 'esta conta do Trello não vê o quadro' : 'Trello respondeu ' + r.status };
  const lists = await r.json(), dia = DIAS_TRELLO[hoje.getUTCDay()];
  const lista = lists.find((l) => foldN(l.name).startsWith(foldN(dia).slice(0, 3)));
  const link = (u) => (/^https:\/\/trello\.com\//.test(u || '') ? u : '');
  const cartoes = (lista?.cards || []).filter((c) => !c.dueComplete).map((c) => ({ nome: c.name.trim(), url: link(c.shortUrl), due: c.due || null }));
  const fim = Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate(), 23 + 3, 59);
  const nomes = cartoes.map((c) => c.nome);
  const vencendoC = lists.flatMap((l) => (l.cards || []).map((c) => ({ c, l: l.name })))
    .filter(({ c }) => c.due && !c.dueComplete && Date.parse(c.due) <= fim && !nomes.includes(c.name.trim()))
    .map(({ c, l }) => ({ nome: c.name.trim(), url: link(c.shortUrl), due: c.due, lista: l, atrasado: Date.parse(c.due) < Date.now() }));
  return { dia, lista: lista?.name || '', doDia: nomes, vencendo: vencendoC.map((c) => c.nome), cartoes, vencendoC };
}
async function trelloRota(req, room, b) {
  const K = process.env.TRELLO_KEY, B = process.env.TRELLO_BOARD || 'ZNyF9CDX';
  if (b.desconectar) { await pool.query('DELETE FROM kv WHERE k = $1', ['tr:' + room]); return json(req, { ok: true, configurado: !!K, conectado: false }) }
  if (!K) return json(req, { configurado: false, conectado: false });
  if (b.iniciar) {
    const ts = String(Date.now()), state = `${room}.${ts}.${assina('tr.' + room + '.' + ts)}`;
    const u = new URL('https://trello.com/1/authorize');
    for (const [k, v] of Object.entries({ expiration: 'never', name: 'Porta', scope: 'read', response_type: 'token', callback_method: 'fragment', key: K, return_url: TR_VOLTA() + '?state=' + encodeURIComponent(state) })) u.searchParams.set(k, v);
    return json(req, { url: u.toString() });
  }
  const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', ['tr:' + room]);
  const info = rows[0] ? JSON.parse(rows[0].v) : null;
  const quadro = `https://trello.com/b/${B}`;
  if (!info && !process.env.TRELLO_TOKEN) return json(req, { configurado: true, conectado: false, quadro });
  let d; try { d = await trelloLe(new Date(Date.now() - 3 * 36e5), room) } catch (e) { d = { erro: String(e?.message || e) } }
  return json(req, { configurado: true, conectado: true, nome: info?.nome || '', quadroNome: info?.quadro || '', quadro, ...(d || {}) });
}
// Volta do Trello: o token chega no "#" da página; um script da própria página manda para cá com o estado assinado.
async function trelloVolta(req, url) {
  const [sala, ts, sig] = String(url.searchParams.get('state') || '').split('.');
  const valido = !!(sala && sig && assina('tr.' + sala + '.' + ts) === sig && Date.now() - Number(ts) < 15 * 60e3);
  if (req.method === 'GET') {
    return new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Trello</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#12141c;color:#eceef6;font-family:system-ui,sans-serif;padding:24px;box-sizing:border-box"><div style="max-width:420px;text-align:center"><h1 id="t" style="font-size:24px">Conectando o Trello…</h1><p id="p" style="color:#9aa1b8;line-height:1.5"></p></div><script>
(async()=>{const T=document.getElementById('t'),P=document.getElementById('p'),tok=(location.hash.match(/token=([A-Za-z0-9]+)/)||[])[1];history.replaceState(null,'',location.pathname+location.search);
if(!tok){T.textContent='Conexão cancelada';P.textContent='Nada foi conectado. Volte à Porta e toque em Conectar Trello se quiser tentar de novo.';return}
try{const r=await fetch(location.pathname+location.search,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:tok})}),j=await r.json();T.textContent=j.ok?'Trello conectado':'Não deu certo';P.textContent=j.msg||''}catch(e){T.textContent='Não deu certo';P.textContent='Sem conexão com o servidor. Tente de novo.'}})();
</script></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
  }
  const resp = (ok, msg, st = 200) => new Response(JSON.stringify({ ok, msg }), { status: st, headers: { 'content-type': 'application/json' } });
  if (req.method !== 'POST') return resp(false, 'método', 405);
  if (!valido) return resp(false, 'O link venceu. Volte à Porta e toque em Conectar Trello de novo.', 400);
  const K = process.env.TRELLO_KEY, B = process.env.TRELLO_BOARD || 'ZNyF9CDX';
  if (!K) return resp(false, 'O Trello ainda não foi ligado no servidor.', 503);
  let b = {}; try { b = await req.json() } catch {}
  const tok = String(b.token || '');
  if (!/^[A-Za-z0-9]{32,128}$/.test(tok)) return resp(false, 'O Trello não mandou uma autorização válida. Tente de novo.', 400);
  const q = `key=${encodeURIComponent(K)}&token=${encodeURIComponent(tok)}`;
  const me = await fetch(`https://api.trello.com/1/members/me?fields=fullName,username&${q}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!me) return resp(false, 'O Trello não confirmou a autorização. Tente de novo.', 400);
  const bd = await fetch(`https://api.trello.com/1/boards/${encodeURIComponent(B)}?fields=name&${q}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!bd) return resp(false, `A conta ${me.fullName || me.username} não tem acesso ao quadro. Entre no Trello com a conta que vê o quadro e tente de novo.`, 403);
  await pool.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', ['tr:' + sala, JSON.stringify({ t: cifra(tok), nome: String(me.fullName || me.username || '').slice(0, 80), quadro: String(bd.name || '').slice(0, 80), em: Date.now() })]);
  return resp(true, `Conta ${me.fullName || me.username} ligada ao quadro ${bd.name}. Pode fechar esta aba e voltar à Porta.`);
}
// ===== Finanças: resumo de vencimentos (✅ pago, 🟡 vence em breve, 🔴 vencido), sempre contando os dias =====
const FD_DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const fdFold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\(vencida\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const fdBRL = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fdHoje = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const fdDias = (data, hoje) => Math.round((Date.parse(String(data).slice(0, 10)) - Date.parse(hoje)) / 864e5);
const fdDM = (data) => String(data).slice(8, 10) + '/' + String(data).slice(5, 7);
const fdPrazo = (d) => d === 0 ? 'vence hoje' : d === 1 ? 'vence amanhã' : d > 1 ? `vence em ${d} dias` : d === -1 ? 'venceu ontem' : `vencido há ${-d} dias`;
const fdDesc = (it) => String(it.descricao || '').replace(/\s*\(vencida\)/i, '').trim();
const fdId = (it) => fdFold(fdDesc(it)) + '|' + String(it.data).slice(0, 10);

async function fdKv(k) { const { rows } = await pool.query('SELECT v FROM kv WHERE k = $1', [k]); return rows[0] ? JSON.parse(rows[0].v) : null; }
async function fdKvSet(k, v) { await pool.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', [k, JSON.stringify(v)]); }

// Lê o resumo: ao vivo com FINANCAS_DB_URL (só leitura); senão, o último resumo guardado. Guarda também o que venceu nos últimos 10 dias.
async function fdResumo(sala) {
  let r = null;
  if (process.env.FINANCAS_DB_URL) {
    try {
      globalThis.__finPool ||= new pg.Pool({ connectionString: process.env.FINANCAS_DB_URL, max: 2 });
      const hoje = fdHoje(), desde = new Date(Date.parse(hoje) - 10 * 864e5).toISOString().slice(0, 10);
      const [a, b] = await Promise.all([globalThis.__finPool.query('SELECT financas.resumo_porta() AS r'), globalThis.__finPool.query('SELECT financas.resumo_porta($1::date) AS r', [desde])]);
      r = a.rows[0].r; r.lido_em = Date.now();
      const vistos = new Set((r.pagar || []).map(fdId));
      r.pagar_recente = (b.rows[0].r.pagar || []).filter((it) => String(it.data).slice(0, 10) <= hoje && !vistos.has(fdId(it)));
      await fdKvSet('financas-resumo:' + sala, r);
    } catch (e) { console.error('financas-diario', e.message); r = null; }
  }
  return r || (await fdKv('financas-resumo:' + sala));
}

function fdItens(r) {
  const visto = new Set(), out = [];
  for (const it of [...(r.pagar_recente || []), ...(r.pagar || [])]) { const id = fdId(it); if (!visto.has(id)) { visto.add(id); out.push({ ...it, id }); } }
  return out;
}

async function fdTexto(sala) {
  const r = await fdResumo(sala);
  if (!r) return null;
  const hoje = fdHoje(), pagos = (await fdKv('financas-pagos:' + sala)) || [], pagoIds = new Set(pagos.map((p) => p.id));
  const venc = [], breve = [], ok = [];
  for (const it of fdItens(r)) {
    const d = fdDias(it.data, hoje), aprox = /aproximad|a confirmar|provis/i.test(it.obs || '') ? ' (aprox.)' : '';
    if (pagoIds.has(it.id)) { if (d >= -15 && d <= 7) ok.push({ d, t: `✅ ${fdDesc(it)} · ${fdBRL(it.valor)} · pago` }); continue; }
    if (d < 0 && d >= -30) venc.push({ d, t: `🔴 ${fdDesc(it)} · ${fdBRL(it.valor)} · ${fdPrazo(d)}` });
    else if (d >= 0 && d <= 7) breve.push({ d, t: `🟡 ${fdDesc(it)} · ${fdBRL(it.valor)}${aprox} · ${fdPrazo(d)}` });
  }
  venc.sort((a, b) => a.d - b.d); breve.sort((a, b) => a.d - b.d); ok.sort((a, b) => a.d - b.d);
  const dt = new Date(Date.parse(hoje));
  const conta = [venc.length ? `🔴 ${venc.length} vencido${venc.length > 1 ? 's' : ''}` : '', breve.length ? `🟡 ${breve.length} vence${breve.length > 1 ? 'm' : ''} em 7 dias` : '', ok.length ? `✅ ${ok.length} pago${ok.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ') || '🟢 Nada vencendo nos próximos 7 dias';
  const L = [`💰 Vencimentos · ${FD_DIAS[dt.getUTCDay()]} ${fdDM(hoje)}`, conta, ''];
  if (venc.length) L.push(...venc.slice(0, 8).map((x) => x.t), '');
  if (breve.length) L.push(...breve.slice(0, 8).map((x) => x.t), '');
  if (ok.length) L.push(...ok.slice(0, 6).map((x) => x.t), '');
  let rod = `Disponível ${fdBRL(r.disponivel)}`;
  if (Number(r.cheque_usado) > 0) rod += ` · cheque especial à parte (${fdBRL(r.cheque_usado)} de ${fdBRL(r.cheque_limite)})`;
  L.push(rod);
  const prox = (r.receber || []).filter((x) => fdDias(x.data, hoje) >= 0);
  if (prox.length) { const dia = String(prox[0].data).slice(0, 10), soma = prox.filter((x) => String(x.data).slice(0, 10) === dia).reduce((s, x) => s + Number(x.valor || 0), 0); L.push(`Próxima entrada: ${fdDM(dia)} (${fdPrazo(fdDias(dia, hoje)).replace('vence', 'entra')}) · ${fdBRL(soma)}`); }
  if (r.lido_em && Date.now() - Number(r.lido_em) > 12 * 3600e3) { const ld = new Date(Number(r.lido_em) - 3 * 3600e3).toISOString(); L.push(`Dados do banco de ${fdDM(ld)} às ${ld.slice(11, 16)}.`); }
  L.push('', 'Pagou alguma? Escreva @agente paguei e o nome da conta.');
  return { texto: L.join('\n').trim(), resumo: conta };
}

// Resumo diário das 8h. Só envia quando chamado pelo gatilho (salas em FIN_DIARIO_ROOMS) ou com enviar:true por quem tem a chave da sala.
async function financasDiario(sala, { enviar, forcar }) {
  const marca = `findiario:${sala}:${fdHoje()}`;
  if (enviar && !forcar && (await fdKv(marca))) return { sala, ja_enviado: true };
  const out = await fdTexto(sala);
  if (!out) return { sala, erro: 'sem resumo guardado' };
  if (!enviar) return { sala, previa: out.texto };
  const id = randomUUID();
  await pool.query('INSERT INTO messages (id, room, dev, sender, body, media, ts) VALUES ($1,$2,$3,$4,$5,NULL,$6)', [id, sala, 'agente', 'Agente', out.texto.slice(0, 8000), Date.now()]);
  await fdKvSet(marca, 1);
  pushToRoom(sala, 'agente', { title: 'Vencimentos', body: out.resumo.slice(0, 140), room: sala, tag: 'porta-' + sala + '-venc' }).catch((e) => console.error(e));
  return { sala, enviado: true, id };
}

// Comandos da sala Finanças: "@agente vencimentos", "@agente paguei <conta>", "@agente não paguei <conta>". Outros pedidos seguem para a IA.
async function fdAgente(sala, texto) {
  const t = fdFold(texto).replace(/\bagente\b/, ' ').trim();
  const responde = async (msg) => {
    await pool.query('INSERT INTO messages (id, room, dev, sender, body, media, ts) VALUES ($1,$2,$3,$4,$5,NULL,$6)', [randomUUID(), sala, 'agente', 'Agente', msg.slice(0, 8000), Date.now()]);
    pushToRoom(sala, 'agente', { title: 'Agente', body: msg.split('\n')[0].slice(0, 140), room: sala, tag: 'porta-' + sala }).catch((e) => console.error(e));
    return msg;
  };
  if (/^(resumo de )?vencimentos?\b/.test(t) || /^o que vence\b/.test(t)) { const out = await fdTexto(sala); return responde(out ? out.texto : 'Ainda não tenho o resumo guardado.'); }
  const m = t.match(/^(nao )?paguei\b(.*)$/);
  if (!m) return null;
  const desfaz = !!m[1], palavras = m[2].split(' ').filter((w) => w.length > 1 && !/^(a|o|as|os|de|do|da|dos|das|conta|fatura|hoje|ja|r|reais)$/.test(w) && !/^\d+$/.test(w));
  const r = await fdResumo(sala);
  if (!r) return responde('Ainda não tenho o resumo guardado para marcar.');
  const hoje = fdHoje(), pagos = (await fdKv('financas-pagos:' + sala)) || [];
  const janela = fdItens(r).filter((it) => { const d = fdDias(it.data, hoje); return d >= -30 && d <= 31; });
  if (!palavras.length) return responde('Qual conta? Exemplo: @agente paguei aluguel');
  const achou = (desfaz ? pagos : janela).filter((it) => palavras.every((w) => fdFold(fdDesc(it)).includes(w)));
  if (!achou.length) return responde(`Não achei "${m[2].trim()}" nas contas deste mês. Escreva o nome como aparece em @agente vencimentos.`);
  achou.sort((a, b) => Math.abs(fdDias(a.data, hoje)) - Math.abs(fdDias(b.data, hoje)));
  const it = achou.find((x) => desfaz || !pagos.some((p) => p.id === x.id)) || achou[0];
  if (desfaz) { await fdKvSet('financas-pagos:' + sala, pagos.filter((p) => p.id !== it.id)); return responde(`↩️ Desmarquei: ${fdDesc(it)} · ${fdBRL(it.valor)} · ${fdPrazo(fdDias(it.data, hoje))}`); }
  if (pagos.some((p) => p.id === it.id)) return responde(`✅ ${fdDesc(it)} já estava marcada como paga.`);
  pagos.push({ id: it.id, descricao: fdDesc(it), data: String(it.data).slice(0, 10), valor: Number(it.valor || 0), em: Date.now() });
  await fdKvSet('financas-pagos:' + sala, pagos.filter((p) => fdDias(p.data, hoje) >= -60));
  return responde(`✅ Marquei como pago: ${fdDesc(it)} · ${fdBRL(it.valor)} · vencimento ${fdDM(it.data)}`);
}
// ===== fim Finanças =====


async function bomDia(sala, { enviar, forcar }) {
  const agora = new Date(Date.now() - 3 * 3600e3);                       // horário de Brasília (UTC-3)
  const hojeISO = agora.toISOString().slice(0, 10);
  const marca = `bomdia:${sala}:${hojeISO}`;
  if (enviar && !forcar) { const { rows } = await pool.query('SELECT 1 FROM kv WHERE k = $1', [marca]); if (rows.length) return { sala, ja_enviado: true }; }
  // primeiro relê as planilhas: o que entrou de madrugada já aparece no bom dia
  await sincronizaTudo(sala, 0).catch(() => null);
  await atualizaChuva(sala).catch((e) => console.error('chuva', e?.message || e));
  const { rows: msgs } = await pool.query('SELECT body, ts FROM messages WHERE room = $1 ORDER BY ts DESC LIMIT 400', [sala]);
  const arquivos = await arquivosDaSala(sala), dados = await dadosDoDia(sala), dm = (i) => `${i.slice(8, 10)}/${i.slice(5, 7)}`;
  // o que ainda falta gerar: compara nome + data da festa com os arquivos da conversa, sem repetir a mesma pessoa
  const pend = new Map();
  for (const m of msgs) {
    if (!m.body || !m.body.includes('\t')) continue;
    let f; try { f = parseFormPaste(m.body); } catch { f = null; }
    if (!f) continue;
    if (f.kind === 'contract') {
      const d = contractFromForm(f), dt = parseDateBR(d.data); if (!dt || !d.responsavel) continue;
      const data = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      if (data >= hojeISO && !Rot.jaGerado(arquivos, { tipo: 'contrato', nome: d.responsavel, data, ts: Number(m.ts) })) pend.set('c' + primeiro(d.responsavel) + data, `contrato de ${d.responsavel} (festa ${dm(data)})`);
    } else {
      const nome = (f.pairs.find(([q]) => /seu nome/i.test(q)) || [])[1] || '';
      const fd = Rot.festaDaMae(nome, dados.festas, hojeISO); if (fd && fd.data < hojeISO) continue;   // a festa já passou: não cobra mais
      if (Number(m.ts) > Date.now() - (fd ? 30 : 10) * 864e5 && !Rot.jaGerado(arquivos, { tipo: 'recreacao', nome, ts: Number(m.ts) })) pend.set('r' + primeiro(nome), `ficha de recreação de ${nome || 'sem nome'}`);
    }
  }
  const amanhaISO = Rot.soma(hojeISO, 1);
  const prox = dados.festas.filter((f) => f.data >= hojeISO && f.data <= Rot.soma(hojeISO, 7));
  const festas = prox.map((f) => `${DIAS_CURTO[Rot.dow(f.data)]} ${dm(f.data)} · ${f.log ? f.festa.split(/\s+[—–-]\s+/)[0] : f.mae}${f.inicio != null ? ` (${fHM(f.inicio)}${f.fim != null ? '–' + fHM(f.fim) : ''})` : ''}${f.data === hojeISO ? ' — hoje!' : ''}${!f.log && !dados.planilha.velha && dados.logAte >= f.data ? ' — não está na planilha da logística' : ''}`);
  const logAlertas = prox.filter((f) => f.log && f.data <= amanhaISO && f.alertas.length).map((f) => `${f.data === hojeISO ? 'Hoje' : 'Amanhã'} · ${f.festa.split(/\s+[—–-]\s+/)[0]}: ${f.alertas.join(', ')}`);
  const chuva = prox.filter((f) => f.data <= Rot.soma(hojeISO, 3) && dados.chuva[f.id] && Rot.chove(dados.chuva[f.id])).map((f) => `${DIAS_CURTO[Rot.dow(f.data)]} ${dm(f.data)} · ${f.mae.split(' ')[0]}${f.bairro ? ' em ' + f.bairro : ''}: ${dados.chuva[f.id].prob}% de chance no horário da festa`);
  const pronto = Rot.resumoPronto({ ...dados, saudacao: 'Bom dia' });
  let tr = null; try { tr = await trelloLe(agora, sala); } catch (e) { tr = { erro: e.message }; }
  const L = [BOM_DIA[agora.getUTCDate() % BOM_DIA.length], ''];
  if (tr && !tr.erro) {
    if (tr.doDia.length) L.push(`📋 Trello de hoje (${tr.lista || tr.dia}):`, ...tr.doDia.map((t) => '• ' + t), '');
    else if (tr.lista) L.push(`📋 Trello: nada pendente em ${tr.lista} 🎉`, '');
    if (tr.vencendo.length) L.push('⏰ Vencendo hoje ou atrasado:', ...tr.vencendo.map((t) => '• ' + t), '');
  } else if (tr?.erro) L.push(`📋 Não consegui ler o Trello (${tr.erro}).`, '');
  if (festas.length) L.push('🎈 Próximas festas:', ...festas.slice(0, 14).map((t) => '• ' + t), ...(festas.length > 14 ? [`• e mais ${festas.length - 14}`] : []), '');
  if (logAlertas.length) L.push('⚠️ Logística para conferir:', ...logAlertas.slice(0, 10).map((t) => '• ' + t), '');
  if (prox.length && dados.planilha.ligada && dados.planilha.velha) L.push('🚚 Logística da semana:', `• A planilha ligada terminou em ${dm(dados.logAte)}. Cole aqui na conversa o link da planilha desta semana que eu troco sozinha.`, '');
  const erros = []; for (const [k, n] of Object.entries(TIPOS_GS)) { const c = await gsCfg(k, sala); if (c?.erro) erros.push(`• ${n}: ${c.erro}`) }
  if (erros.length) L.push('⚠️ Planilhas que não consegui ler:', ...erros, '');
  if (chuva.length) L.push('⚠️ Previsão de chuva:', ...chuva.map((t) => '• ' + t), '');
  if (pronto) L.push('✉️ Já deixei escrito (abra o painel do dia):', '• ' + pronto, '');
  if (pend.size) L.push('📝 Ainda falta gerar (toque em Criar):', ...[...pend.values()].slice(0, 10).map((t) => '• ' + t), '');
  if (!festas.length && !pend.size && !logAlertas.length && !(tr && !tr.erro && (tr.doDia.length || tr.vencendo.length))) L.push('Tudo em dia por aqui. Aproveita o café ☕', '');
  // segunda-feira: resumo da semana anterior (o que a Porta gerou e o feedback)
  if (agora.getUTCDay() === 1) {
    const semana = Date.now() - 7 * 864e5, gerados = arquivos.map((a) => ({ n: foldN(a.n).replace(/20(?=[a-z])/g, ' '), ts: a.ts })).filter((a) => a.ts > semana && /^(contrato_le_brinquet_|recreacao|acervo )/.test(a.n));
    const { rows: fr } = await pool.query('SELECT v FROM kv WHERE k = $1', ['fb:' + sala]);
    const fb = (fr[0] ? JSON.parse(fr[0].v) : []).filter((x) => x.t > semana);
    const ruins = fb.filter((x) => !x.ok);
    L.push('📊 Semana passada na Porta:', `• ${gerados.filter((a) => a.n.startsWith('contrato')).length} contratos, ${gerados.filter((a) => a.n.startsWith('recreacao')).length} fichas e ${gerados.filter((a) => a.n.startsWith('acervo')).length} acervos gerados`, `• Feedback: ${fb.length - ruins.length} 👍 e ${ruins.length} 👎`, ...ruins.slice(0, 5).map((x) => `  – ${x.tipo}${x.nome ? ' (' + x.nome + ')' : ''}: ${x.nota || 'sem comentário'}`), '');
  }

  const texto = L.join('\n').trim();
  // faxina: contadores antigos de leitura de print
  await pool.query("DELETE FROM kv WHERE k LIKE 'ia:%' AND right(k, 10) < $1", [hojeISO]).catch(() => {});
  if (!enviar) return { sala, previa: texto, trello: tr ? (tr.erro || 'ok') : 'não configurado' };
  const id = randomUUID();
  await pool.query('INSERT INTO messages (id, room, dev, sender, body, media, ts) VALUES ($1,$2,$3,$4,$5,NULL,$6)', [id, sala, 'agente', 'Agente', texto.slice(0, 8000), Date.now()]);
  await pool.query("INSERT INTO kv (k, v) VALUES ($1, '1') ON CONFLICT (k) DO UPDATE SET v = '1'", [marca]);
  pushToRoom(sala, 'agente', { title: 'Agente', body: texto.split('\n')[0].slice(0, 140), room: sala, tag: 'porta-' + sala }).catch((e) => console.error(e));
  return { sala, enviado: true, id };
}

// Pedidos que não precisam de IA: "@agente contrato da Natasha" traz a resposta da planilha com o botão de gerar; "@agente atualiza as planilhas" relê tudo agora
async function agenteAtalho(room, texto, responde) {
  const t = foldN(texto).replace(/[@＠]agente\b/g, ' ');
  if (/\bplanilhas?\b/.test(t) && /\b(atualiza|atualizar|sincroniza|sincronizar|le|ler|rele|reler)\b/.test(t)) {
    await sincronizaTudo(room, 0); const st = []; for (const [k, n] of Object.entries(TIPOS_GS)) { if (k === 'acervo') continue; const c = await gsCfg(k, room); if (c) st.push(`${c.erro ? '⚠️' : '✓'} ${n}${c.erro ? ': ' + c.erro : ''}`) }
    return responde(st.length ? `Li as planilhas agora:\n${st.join('\n')}` : 'Nenhuma planilha está ligada nesta conversa.');
  }
  // "@agente quais festas temos no fim de semana?": responde direto dos contratos e da logística (nada disso vai para a IA)
  if (/\b(quais|quantas|lista|listar|mostra|mostrar|que|tem|temos|proximas?)\b[^?]*\bfestas?\b/.test(t) && !/\b(quem|onde|monitor\w*|motorist\w*|recreador\w*|enderec\w*|horari\w*|kits?|brinquedos?|contratos?|valor\w*|pag\w*)\b/.test(t)) {
    const { festas, hoje, planilha } = await dadosDoDia(room), seg = Rot.segundaDe(hoje), wd = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'].findIndex((n) => new RegExp(`\\b${n}\\b`).test(t)), dm = (i) => `${i.slice(8, 10)}/${i.slice(5, 7)}`;
    const dt = t.match(/\b(\d{1,2})\/(\d{1,2})\b/) || t.match(/\bdia (\d{1,2})\b/); let de = hoje, ate = Rot.soma(hoje, 7), nome = 'nos próximos 7 dias';
    if (dt) { const m = dt[2] ? +dt[2] : +hoje.slice(5, 7) + (+dt[1] < +hoje.slice(8, 10) ? 1 : 0), a = +hoje.slice(0, 4) + (m > 12 || (dt[2] && m < +hoje.slice(5, 7) - 6) ? 1 : 0); de = ate = `${a}-${String((m - 1) % 12 + 1).padStart(2, '0')}-${dt[1].padStart(2, '0')}`; nome = 'em ' + dm(de) }
    else if (/\bhoje\b/.test(t)) { ate = hoje; nome = 'hoje' } else if (/\bamanha\b/.test(t)) { de = ate = Rot.soma(hoje, 1); nome = 'amanhã' }
    else if (/semana que vem|proxima semana/.test(t)) { de = Rot.soma(seg, 7); ate = Rot.soma(seg, 13); nome = `de ${dm(de)} a ${dm(ate)}` } else if (/fim de semana|\bfds\b|final de semana/.test(t)) { de = [hoje, Rot.soma(seg, 4)].sort().at(-1); ate = Rot.soma(seg, 6); nome = `de ${dm(de)} a ${dm(ate)}` }
    else if (wd >= 0) { const d = Rot.soma(hoje, (wd - Rot.dow(hoje) + 7) % 7); de = ate = d; nome = `${Rot.DIA[wd]} (${dm(d)})` }
    const L = festas.filter((f) => f.data >= de && f.data <= ate);
    return responde(L.length ? `🎈 ${L.length} festa${L.length > 1 ? 's' : ''} ${nome}\n${L.slice(0, 25).map((f) => `• ${DIAS_CURTO[Rot.dow(f.data)].toLowerCase()} ${dm(f.data)} · ${f.inicio != null ? `${Rot.hora(f.inicio)}–${Rot.hora(f.fim)} · ` : ''}${f.mae}${f.crianca ? ` (${f.crianca})` : ''}${f.kit ? ' · ' + f.kit : ''}${f.bairro ? ' · ' + f.bairro : ''}${f.data < hoje ? '' : f.log ? (f.alertas.length ? ' · ⚠️ ' + f.alertas.join(', ').toLowerCase() : ' · ✓ pronta') : ' · só no contrato'}`).join('\n')}${planilha.velha ? `\nA planilha de logística ligada terminou em ${dm(planilha.ate)}: cole o link da desta semana para eu conferir a equipe.` : ''}` : `Nenhuma festa ${nome} nos contratos nem na logística.`);
  }
  if (!/\bcontratos?\b/.test(t) || !/\b(gera|gerar|gere|faz|fazer|faca|cria|criar|crie|monta|montar|abre|abrir|puxa|puxar|acha|achar|busca|buscar|procura|manda|mandar|traz|contrato d[aeo])\b/.test(t)) return null;
  const q = Docs.nameTokens(t).filter((w) => !/^(gera|gerar|gere|faz|fazer|faca|cria|criar|crie|monta|montar|abre|abrir|puxa|puxar|acha|achar|busca|buscar|procura|manda|mandar|traz|contratos?|pra|para|por|favor|me|um|uma|novo|nova|pode|consegue|o|a|os|as|cliente|no|na|em|com|esse|essa|este|esta|aqui|ai|pfv|pf|oi|ola|bom|boa|dia|tarde|noite)$/.test(w));
  if (!q.length) return null;
  const cfg = await gsCfg('contratos', room); if (!cfg) return responde('A planilha “Dados para contrato” não está ligada nesta conversa. Ligue em Contas e planilhas.');
  let cab, linhas; try { ({ cab, linhas } = await lerRespostas(cfg, room)) } catch (e) { return responde(`Não consegui ler a planilha de contratos agora: ${e.message}.`) }
  const hoje = hojeBR(), ach = new Map();
  for (const l of linhas) { const m = Rot.marcas(cab, l, 'contratos'), tk = Docs.nameTokens(m.nome); if (q.every((w) => tk.some((u) => u === w || (w.length >= 4 && u.startsWith(w))))) ach.set(m.b, { m, l }) }
  const br = (i) => i ? i.split('-').reverse().join('/') : 'sem data', todas = [...ach.values()].sort((a, b) => b.m.data.localeCompare(a.m.data)), fut = todas.filter((x) => x.m.data >= hoje), alvo = fut.length ? fut : todas.slice(0, 1);
  if (!todas.length) return responde(`Não achei resposta de “${q.join(' ')}” na planilha Dados para contrato (${linhas.length} respostas lidas agora). Confira o nome ou se ela já preencheu o formulário.`);
  if (alvo.length > 1) return responde(`Achei ${alvo.length} festas com esse nome:\n${alvo.slice(0, 6).map((x) => `• ${x.m.nome}, festa ${br(x.m.data)}`).join('\n')}\nMe diz o nome completo.`);
  const { m, l } = alvo[0], feito = Rot.jaGerado(await arquivosDaSala(room), { tipo: 'contrato', nome: m.nome, data: m.data, ts: Date.now() });
  await postaAgente(room, Rot.linhaTexto(cab, l));
  return responde(`Achei a resposta de ${m.nome}, festa ${br(m.data)}. ${feito ? 'O contrato dela já foi gerado; se precisar refazer, toque em Gerar no quadro acima.' : 'Toque em 📄 Gerar contrato no quadro acima: já vem preenchido, falta só conferir kit, frete e brinquedos.'}`);
}

// @agente: quem escreve "@agente ..." na conversa recebe uma resposta da IA (Gemini), como mensagem do Agente.
// Roda depois de gravar a mensagem, sem segurar o envio. A chave fica só na variável GEMINI_API_KEY da Function.
async function agenteResponde(room, texto, dev, sender) {
  if (dev === 'agente' || !/(^|\s)[@＠]agente\b/i.test(texto)) return null;
  if (/^fin-/.test(room)) { const fin = await fdAgente(room, texto); if (fin) return fin; }
  const responde = async (msg) => {
    await pool.query('INSERT INTO messages (id, room, dev, sender, body, media, ts) VALUES ($1,$2,$3,$4,$5,NULL,$6)', [randomUUID(), room, 'agente', 'Agente', msg.slice(0, 8000), Date.now()]);
    pushToRoom(room, 'agente', { title: 'Agente', body: msg.split('\n')[0].slice(0, 140), room, tag: 'porta-' + room }).catch((e) => console.error(e));
    return msg;
  };
  if (!/^fin-/.test(room)) { const at = await agenteAtalho(room, texto, responde); if (at) return at; }
  const KEY = process.env.GEMINI_API_KEY;
  if (!KEY) return responde('Ainda não consigo responder: falta configurar a chave da IA no servidor.');
  // limite por sala: 60 perguntas por dia (protege a cota grátis); a chave termina na data para a faxina do bom dia
  const agora = new Date(Date.now() - 3 * 36e5), hoje = agora.toISOString().slice(0, 10);
  const { rows: lim } = await pool.query("INSERT INTO kv (k, v) VALUES ($1, '1') ON CONFLICT (k) DO UPDATE SET v = (kv.v::int + 1)::text RETURNING v", [`ia:ag:${room}:${hoje}`]);
  if (Number(lim[0].v) > 60) return Number(lim[0].v) === 61 ? responde('Já respondi 60 perguntas hoje nesta conversa. Amanhã eu volto.') : null;
  // contexto: últimas mensagens de texto da conversa
  const { rows: msgs } = await pool.query('SELECT sender, dev, body, media FROM messages WHERE room = $1 ORDER BY ts DESC LIMIT 40', [room]);
  const conversa = msgs.reverse().map((m) => {
    const quem = m.dev === 'agente' ? 'Agente' : (m.sender || 'Alguém');
    const b = String(m.body || '');
    const t = b.includes('\t') ? '[tabela]' : m.dev === 'agente' && /^(🎈|📋|🔁|🚚|Achei a resposta)/u.test(b) ? '[lista do Agente]' : b.replace(/\s+/g, ' ').slice(0, 300);   // listas tiradas das planilhas não vão para a IA
    return `${quem}: ${t || (m.media ? '[arquivo ' + (m.media.name || '') + ']' : '')}`;
  }).join('\n');
  // contexto: festas de hoje até daqui a 3 dias, da logística guardada na sala
  const hm = (v) => (v == null || v === '' || isNaN(v) ? '' : String(Math.floor(v / 60) % 24).padStart(2, '0') + ':' + String(Math.round(v % 60)).padStart(2, '0'));
  let festas = 'Sem logística guardada nesta conversa.';
  try {
    const { rows: lr } = await pool.query('SELECT v FROM kv WHERE k = $1', ['log:' + room]);
    if (lr[0]) {
      const fim = new Date(agora.getTime() + 3 * 864e5).toISOString().slice(0, 10);
      const L = (JSON.parse(lr[0].v).festas || []).filter((f) => f.data >= hoje && f.data <= fim).slice(0, 40);
      festas = L.length ? L.map((f) => [`${f.data.slice(8, 10)}/${f.data.slice(5, 7)} ${hm(f.inicio)}–${hm(f.fim)} ${f.festa}`, f.bairro && 'bairro ' + f.bairro, f.kit && 'kit ' + f.kit, f.monitoras && 'monitoras ' + f.monitoras, f.recreadores && 'recreadores ' + f.recreadores, f.montagem && 'montagem ' + f.montagem, f.motoIda && 'moto ida ' + f.motoIda, f.motoVolta && 'moto volta ' + f.motoVolta, f.montIni != null && f.montIni !== '' && 'montar ' + hm(f.montIni) + '–' + hm(f.montFim), f.alerta && 'alerta: ' + f.alerta].filter(Boolean).join(' · ')).join('\n') : 'Nenhuma festa entre hoje e os próximos 3 dias.';
    }
  } catch (e) { console.error('agente log', e); }
  const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const sistema = 'Você é o Agente da Porta, um assistente dentro de um chat de trabalho. Ajuda a organizar as festas infantis da Le Brinquet: logística, equipe, horários e recados. ' +
    'Responda em português do Brasil, curto e direto (até 5 linhas), sem markdown pesado. Use só o que está na conversa e na logística abaixo. ' +
    'Se a informação não estiver lá, diga que não sabe; nunca invente nomes, horários ou valores.';
  const pergunta = `Agora: ${DIAS[agora.getUTCDay()]}, ${hoje.slice(8, 10)}/${hoje.slice(5, 7)}/${hoje.slice(0, 4)} ${hm(agora.getUTCHours() * 60 + agora.getUTCMinutes())} (horário de Brasília).\n\n` +
    `Festas de hoje até daqui a 3 dias:\n${festas}\n\nÚltimas mensagens da conversa:\n${conversa}\n\n` +
    `Responda à última mensagem de ${sender || 'quem chamou'} que menciona @agente: ${texto.slice(0, 2000)}`;
  let last = '';
  for (const model of ['gemini-3.5-flash', 'gemini-4-hydrogen', 'gemini-flash-latest', 'gemini-2.5-flash']) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY }, signal: AbortSignal.timeout(30000),
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents: [{ role: 'user', parts: [{ text: pergunta }] }], generationConfig: { maxOutputTokens: 1024 } }),
      });
      const g = await r.json().catch(() => ({}));
      const resp = (g.candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join('').trim();
      if (r.ok && resp) return responde(resp);
      last = g.error?.message || (r.ok ? 'resposta vazia' : 'erro ' + r.status);
      if (r.status === 401 || r.status === 403 || (r.status === 400 && /api key/i.test(last))) break;
    } catch (e) { last = String(e?.message || e); }
  }
  console.error('agente', last);
  return responde('Não consegui responder agora (a IA não respondeu). Tenta de novo em instantes.');
}

export default {
  async fetch(req) {
    try { return await handle(req); }
    catch (e) { console.error(e); return json(req, { error: 'erro interno' }, 500); }
  },
};
