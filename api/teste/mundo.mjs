// Mundo de mentira para os testes: relógio, planilhas do Google, previsão do tempo, Trello e armazenamento. Nenhum nome aqui é real.
import { createHash, createCipheriv, randomBytes } from 'node:crypto';
import pg from 'pg';
const realNow = Date.now.bind(Date), RealDate = Date; let off = 0;
globalThis.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(realNow() + off) } static now() { return realNow() + off } };
export const relogio = (iso) => { off = RealDate.parse(iso) - realNow() };
process.env.TZ = 'UTC';
export const SALA = 'p-teste', CHAVE = 'chave-de-teste-0001', SEGREDO = 'segredo-falso';
export const DB = process.env.DB_TESTE || 'porta_teste';
Object.assign(process.env, {
  DATABASE_URL: `postgres://postgres@127.0.0.1:55432/${DB}`, NEON_REALTIME_SECRET: 'nrt_live_1' + Buffer.alloc(32, 7).toString('base64url'), NEON_REALTIME_URL: 'http://127.0.0.1:1/rt',
  S3_ENDPOINT: 'http://s3.teste', S3_KEY_ID: 'a', S3_SECRET: 'b', S3_BUCKET: 'balde', GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: SEGREDO, BOMDIA_ROOMS: SALA, TRELLO_KEY: 'k', TRELLO_TOKEN: 't', ALLOWED_ORIGINS: 'http://127.0.0.1:8788,https://bernardolamin.github.io', GEMINI_API_KEY: 'chave-falsa',
});
export const CT = ['Carimbo de data/hora', '🎈Nome do (a) aniversariante:', '📄 Nome completo do responsável pelo contrato:', '🆔 Identidade ou CPF:', '📞 Telefone para contato:', '📝 Qualificação civil:', '📍 Endereço residencial:', '📭 Endereço do evento:', '📅 Data do evento:', '⏰ Horário do início do evento:', '⏰ Horário do fim do evento:', '🛝 Brinquedoteca:', '➕ Serviço Adicional:', 'Como conheceu a Le Brinquet ?', '🏰 Inflável:', '➕ Serviço Adicional: [Row 1]', 'ID Cliente'];
export const RC = ['Carimbo de data/hora', 'Quantas crianças confirmadas?', 'Qual a média de idade?', 'Caixa de som com música infantil', 'Hora do Lanchinho', 'Qual a brincadeira que seu filho(a) mais ama e não pode faltar?', 'Podemos fazer tatuagens temporárias?', 'Podemos fazer bolas de sabão?', 'Podemos fazer escultura com balões?', 'Brincadeiras! 🥳', 'Terá alguma outra recreação, como entrada de personagem vivo?', 'Se você tiver algum comentário, sugestão ou informação adicional que gostaria de compartilhar, por favor, escreva aqui!', 'Seu nome'];
export const cpf = (n) => { const d = String(n).padStart(9, '0').split('').map(Number); for (const k of [9, 10]) { let s = 0; for (let i = 0; i < k; i++) s += d[i] * (k + 1 - i); d.push((s * 10) % 11 % 10) } const x = d.join(''); return `${x.slice(0, 3)}.${x.slice(3, 6)}.${x.slice(6, 9)}-${x.slice(9)}` };
let nId = 900;
export const contrato = (carimbo, mae, cri, data, ini, fim, end, kit = 'Oui (pequeno)', extra = 'N/A', x = {}) => [carimbo, cri, mae, x.cpf || cpf(100000000 + [...mae].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 899999999, 7)), x.tel || '21 99999-' + String(1000 + mae.length * 37).slice(0, 4), 'Brasileira, casada', 'Rua da Casa, 1', end, data, ini + ':00', fim + ':00', kit, extra, 'Instagram', '', '', x.id || 'LB' + String(nId++).padStart(4, '0')];
const serial = (iso) => Math.round((RealDate.parse(iso + 'T00:00:00Z') - RealDate.UTC(1899, 11, 30)) / 864e5), hr = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return (h * 60 + (m || 0)) / 1440 };
export const linhaLog = (iso, ini, fim, festa, end, bairro, kit, serv, o = {}) => [serial(iso), hr(ini), hr(fim), festa, end, bairro, kit, serv, o.procurar || '', o.lib ? hr(o.lib) : '', o.mon || '', o.rec || '', o.mont || '', o.ida || '', o.volta || '', o.tempo ? hr(o.tempo) : '', o.pronta ? hr(o.pronta) : '', o.mi ? hr(o.mi) : '', o.mf ? hr(o.mf) : '', o.dep ? hr(o.dep) : '', o.traj ? hr(o.traj) : '', o.che ? hr(o.che) : '', o.bus ? hr(o.bus) : '', o.alerta ?? 'OK', o.obs || '', o.valor || ''];
const TAB = [['Kit', 'Tempo', '', 'Bairro', 'Trajeto', '', '', '', '', 'Parâmetro', 'Valor']];
export const logistica = (linhas) => ({ 'Logística': [['LOGÍSTICA'], ['Data', 'Início', 'Fim', 'Festa', 'Endereço', 'Bairro', 'Kit', 'Serviços', 'Procurar', 'Liberação', 'Monitoras', 'Recreadores', 'Montagem', 'Moto ida', 'Moto volta', 'Tempo', 'Pronta', 'Mont. início', 'Mont. fim', 'Depósito', 'Trajeto', 'Chegada', 'Busca', 'Alerta', 'Obs', 'Valor'], ...linhas], Tabelas: TAB });
export const planilhas = {};   // id -> { titulo, abas: {nome: linhas}, erro }
export const s3 = new Map(); export const chamadas = { google: 0, gemini: 0, chuva: 0, trello: 0, outras: [] };
export const chuvaDe = {};      // 'AAAA-MM-DD' -> [prob, mm]
export let trelloHoje = ['Cartão de teste'];
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
const nativo = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const req = input instanceof Request ? input : null, url = new URL(req ? req.url : String(input)), method = (init.method || req?.method || 'GET').toUpperCase();
  if (url.hostname === '127.0.0.1') return nativo(input, init);
  if (url.hostname === 'oauth2.googleapis.com') return J({ access_token: 'falso', expires_in: 3600 });
  if (url.hostname === 'sheets.googleapis.com') {
    chamadas.google++; await new Promise((r) => setTimeout(r, 15));
    const id = decodeURIComponent(url.pathname.split('/')[3].split(':')[0]), P = planilhas[id];
    if (!P) return J({ error: { message: 'Requested entity was not found.' } }, 404); if (P.erro) return J({ error: { message: 'sem acesso' } }, P.erro);
    if (!url.pathname.includes('/values')) return J({ properties: { title: P.titulo }, sheets: Object.keys(P.abas).map((title) => ({ properties: { title } })) });
    const vr = []; for (const f of url.searchParams.getAll('ranges')) { const aba = f.match(/^'(.*)'!/)[1]; if (!P.abas[aba]) return J({ error: { message: 'Unable to parse range: ' + f } }, 400); vr.push({ range: f, values: P.abas[aba] }) }
    return J({ valueRanges: vr });
  }
  if (url.hostname === 'api.open-meteo.com') {
    chamadas.chuva++; const n = url.searchParams.get('latitude').split(',').length, h = { time: [], precipitation_probability: [], precipitation: [] }, d0 = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    for (let i = 0; i < 8; i++) { const dia = new RealDate(RealDate.parse(d0 + 'T12:00:00Z') + i * 864e5).toISOString().slice(0, 10); for (let k = 0; k < 24; k++) { h.time.push(`${dia}T${String(k).padStart(2, '0')}:00`); const [p, mm] = chuvaDe[dia] || [10, 0]; h.precipitation_probability.push(k >= 12 ? p : 0); h.precipitation.push(k >= 12 ? mm / 12 : 0) } }
    const um = { hourly: h }; return J(n > 1 ? Array.from({ length: n }, () => um) : um);
  }
  if (url.hostname === 'api.trello.com') { chamadas.trello++; return J(['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'].map((name) => ({ name, cards: name === 'SÁBADO' || name === 'DOMINGO' ? [] : trelloHoje.map((n) => ({ name: n, due: null, dueComplete: false, shortUrl: 'https://trello.com/c/x' })) }))) }
  if (url.hostname === 's3.teste') { const k = decodeURIComponent(url.pathname); if (method === 'PUT') { const b = init.body ?? (req ? await req.arrayBuffer() : ''); s3.set(k, Buffer.from(b)); return new Response('', { status: 200 }) } return s3.has(k) ? new Response(s3.get(k)) : new Response('', { status: 404 }) }
  if (url.hostname === 'generativelanguage.googleapis.com') { chamadas.gemini++; chamadas.ultimoGemini = init.body; return J({ candidates: [{ content: { parts: [{ text: 'resposta da IA' }] } }] }) }
  chamadas.outras.push(url.href); return J({ error: 'bloqueado no teste' }, 500);
};
export async function novoBanco() {
  const a = new pg.Client({ connectionString: 'postgres://postgres@127.0.0.1:55432/postgres' }); await a.connect(); await a.query(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`); await a.query(`CREATE DATABASE ${DB}`); await a.end();
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
  await c.query(`CREATE TABLE kv (k text primary key, v text not null); CREATE TABLE messages (id uuid primary key, room text not null, dev text not null, sender text not null default '', body text not null default '', media jsonb, ts bigint not null); CREATE TABLE presence (room text not null, dev text not null, name text not null default '', seen bigint not null, primary key (room, dev)); CREATE TABLE push_subs (endpoint text not null, room text not null, dev text not null, sub jsonb not null, created_at bigint not null, primary key (endpoint, room)); CREATE TABLE rooms (id text primary key, key_hash text not null, created_at timestamptz not null default now())`);
  const chave = createHash('sha256').update('porta-oauth:' + SEGREDO).digest(), iv = randomBytes(12), ci = createCipheriv('aes-256-gcm', chave, iv), x = Buffer.concat([ci.update('token-falso', 'utf8'), ci.final()]);
  await c.query('INSERT INTO kv VALUES ($1,$2)', ['gu:' + SALA, JSON.stringify({ rt: [iv, ci.getAuthTag(), x].map((b) => b.toString('base64url')).join('.'), email: 'teste@exemplo.com' })]);
  return c;
}
