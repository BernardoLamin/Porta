// Testes da API com planilhas, relógio e banco de mentira (nenhum nome é real). Precisa de um Postgres local na porta 55432, usuário postgres, sem senha.
import * as M from './mundo.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
const { SALA, CHAVE, planilhas, contrato, linhaLog, logistica, s3, chamadas, chuvaDe, relogio, CT, RC } = M;
const JSZip = createRequire(new URL('../package.json', import.meta.url))('jszip');
let ok = 0, ruim = 0; const t = (nome, cond, extra = '') => { cond ? ok++ : ruim++; console.log(`${cond ? '  ok ' : 'FALHA'} ${nome}${cond ? '' : '  → ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 900)}`) };
relogio('2027-01-11T12:00:00Z');   // segunda, 9h em Brasília
const db = await M.novoBanco();
await db.query('INSERT INTO rooms (id, key_hash) VALUES ($1,$2)', [SALA, createHash('sha256').update(SALA + ':' + CHAVE).digest('hex')]);
const A = 'planilhaAntiga_semana04a10_xxxxxxxxxxxxx', B = 'planilhaNova_semana11a17_yyyyyyyyyyyyy', C = 'planilhaQualquer_sem_logistica_zzzzzzzz', V = 'planilhaBemVelha_novembro_wwwwwwwwwww', G = 'contratos_id_aaaaaaaaaaaaaaaaaaaaaaaa', R = 'recreacao_id_bbbbbbbbbbbbbbbbbbbbbbbb';
const velhos = Array.from({ length: 40 }, (_, i) => contrato(`0${1 + i % 9}/10/2026 10:${String(i).padStart(2, '0')}:00`, `Cliente Antiga ${'ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMN'[i]}${i}`, 'Kid', `${String(1 + i % 27).padStart(2, '0')}/11/2026`, '15:00', '18:00', 'Rua Velha, 1 - Tijuca'));
const amanda = contrato('02/12/2026 10:00:11', 'Amanda Teste Prado', 'Theo', '16/01/2027', '15:00', '18:00', 'Rua Um, 100 - Leblon');
const bruna = contrato('09/01/2027 11:25:31', 'Bruna Exemplo Lima', 'Bia e Leo', '16/01/2027', '10:00', '13:00', 'Rua Dois, 20 - Tijuca', 'Merci (médio)', 'Recreação');
const carla = contrato('08/01/2027 09:10:00', 'Carla Modelo Souza', 'Caio', '17/01/2027', '16:00', '20:00', 'Estrada Três, 3 - Itaipava, Petrópolis', 'Jolie (grande)', 'Musicalização');
const elisa = contrato('07/01/2027 20:00:05', 'Elisa Fulana Dias', 'Eva', '17/01/2027', '11:00', '15:00', 'Rua Quatro, 4 - Urca');
planilhas[G] = { titulo: 'Dados para contrato (respostas)', abas: { 'Respostas Forms - Não alterar': [CT, ...velhos, amanda, elisa, contrato('04/01/2027 08:00:00', 'Joana Antes Conexao', 'Lia', '20/02/2027', '15:00', '18:00', 'Rua Nove, 9 - Gávea'), carla, bruna], Outra: [['x']] } };
planilhas[R] = { titulo: 'Recreação (respostas)', abas: { 'Respostas ao formulário 1': [RC, ['01/11/2026 10:00:00', '20', '5', 'Sim', '16h', 'Pega-pega', 'Sim', 'Sim', 'Não', 'Corda', 'Não', '', 'Cliente Antiga A0']] } };
const passada = [linhaLog('2027-01-09', '15:00', '18:00', 'Fabiana Passada — Gil', 'Rua Cinco, 5', 'Ipanema', 'Merci (médio)', 'Recreação + Pula pula', { lib: '11:00', procurar: 'Portaria', mon: 'Laura Frias', rec: 'Tia Pipoca', mont: 'Laura Frias', ida: 'Paula 1A', volta: 'Paula 1A', tempo: '2:00', pronta: '14:30', mi: '12:30', mf: '14:30', dep: '11:20', traj: '0:40', che: '12:30', bus: '18:30' }), linhaLog('2027-01-10', '10:00', '14:00', 'Gabriela Passada — Hugo', 'Rua Seis, 6', 'Lagoa', 'Oui (pequeno)', '', { lib: '08:00', mon: 'Julia', mont: 'Julia', ida: 'Fabio 1', tempo: '1:00', pronta: '09:30', mi: '08:30', mf: '09:30', dep: '07:20', traj: '0:40', che: '08:30', bus: '14:30' })];
planilhas[A] = { titulo: 'Semana 04/01 a 10/01', abas: logistica(passada) };
const semana = [linhaLog('2027-01-16', '10:00', '13:00', 'Bruna Lima — Bia e Leo', 'Rua Dois, 20', 'Tijuca', 'Merci (médio)', 'Recreação', { lib: '07:00', procurar: 'Bruna 2199', mon: 'Marcelle + vaga de treinamento', rec: 'Sol', mont: 'Marcelle', ida: 'Tacilene 1B', volta: '', tempo: '1:30', pronta: '09:30', mi: '08:00', mf: '09:30', dep: '06:40', traj: '0:50', che: '08:00', bus: '13:30', obs: 'montagem na grama' }),
  linhaLog('2027-01-16', '15:00', '18:00', 'Amanda Prado — Theo', 'Rua Um, 100', 'Leblon', 'Oui (pequeno)', 'Pula pula Baby Castle', { mon: 'Laura Frias + Agatha', mont: 'Laura Frias', ida: 'Paula 1A', tempo: '1:30', pronta: '14:30', mi: '13:00', mf: '14:30', dep: '12:00', traj: '0:35', che: '13:00', bus: '18:30', alerta: 'Falta liberação da mãe' }),
  linhaLog('2027-01-17', '16:00', '20:00', 'Carla Souza — Caio', 'Estrada Três, 3', 'Petrópolis', 'Jolie (grande)', 'Musicalização', { lib: '10:00', procurar: 'Caseiro José', mon: 'Marcelle', mont: 'Marcelle', ida: 'Lalamove', tempo: '3:00', pronta: '15:30', mi: '12:30', mf: '15:30', dep: '10:00', traj: '2:00', che: '12:30', bus: '20:30' })];
planilhas[B] = { titulo: 'Semana 11/01 a 17/01', abas: logistica(semana) };
planilhas[C] = { titulo: 'Lista de compras', abas: { Página1: [['a']] } };
planilhas[V] = { titulo: 'Semana de novembro', abas: logistica([linhaLog('2026-11-14', '15:00', '18:00', 'Antiga — X', 'Rua', 'Leblon', 'Oui (pequeno)', '', {})]) };
const kv = (k, v) => db.query('INSERT INTO kv VALUES ($1,$2) ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v', [k, JSON.stringify(v)]);
await kv('gscontratos:' + SALA, { id: G, nome: 'Dados para contrato', vistos: 44, ok: Date.now() - 864e5, em: Date.now() - 5 * 864e5 }); await kv('gsrecreacao:' + SALA, { id: R, nome: 'Recreação', vistos: 1, ok: Date.now() - 864e5 }); await kv('gs:' + SALA, { id: A, nome: 'Semana 04/01 a 10/01', ok: Date.now() - 864e5 });
const linha = (l) => CT.join('\t') + '\n' + l.join('\t');
const msg = (body, media = null, dev = 'maria', ts = Date.now() - 3600e3) => db.query('INSERT INTO messages VALUES ($1,$2,$3,$4,$5,$6,$7)', [randomUUID(), SALA, dev, 'Maria', body, media, ts]);
await msg(linha(amanda), null, 'agente', Date.now() - 40 * 864e5); await msg(linha(elisa), null, 'agente', Date.now() - 4 * 864e5);
await msg('', { obj: SALA + '/1/x.pdf', type: 'application/pdf', name: 'Contrato_Le_Brinquet_Carla Modelo Souza_17_01_2027.pdf', size: 1 }, 'maria', Date.now() - 2 * 864e5);
await msg('', { obj: SALA + '/2/x.pdf', type: 'application/pdf', name: 'Contrato_Le_Brinquet_Amanda Teste Prado_16_01_2027.pdf', size: 1 }, 'maria', Date.now() - 30 * 864e5);
await msg(`*Equipe Le Brinquet* \n\n*Motorista*\nAna Paula Frias\nCPF: ${M.cpf(222333444)}\n\n*Monitora 1*\nNome: Laura Frias\nCPF: ${M.cpf(333444555)}\n\n\n*Monitora 2*\nAgatha Peixoto \nCPF ${M.cpf(444555666)}`);
await msg(`Equipe Outra Musicalização\nNome: Fulano Externo\nNome: Beltrana Externa\nCPF: ${M.cpf(1)}\nCPF:${M.cpf(2)}`);

const api = (await import(process.argv[2] || new URL('../porta-api.mjs', import.meta.url).href)).default;
const chama = async (path, body = {}, key = CHAVE) => { const r = await api.fetch(new Request('http://x/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ room: SALA, key, ...body }) })); return { s: r.status, j: await r.json() } };
const msgs = async () => (await db.query('SELECT * FROM messages WHERE room=$1 ORDER BY ts, id', [SALA])).rows, conta = async (re) => (await msgs()).filter((m) => re.test(m.body)).length;
const espera = async (f, n = 60) => { for (let i = 0; i < n; i++) { if (await f()) return true; await new Promise((r) => setTimeout(r, 50)) } return false };
const passa = (min) => { const h = new Date(Date.now() + min * 60e3).toISOString(); relogio(h) };

console.log('\n1. Estreia: resgata só o que faltou');
let r = await chama('log', {}); t('/log responde', r.s === 200, r.j);
t('resposta da Bruna, que nunca tinha chegado, aparece', await conta(/\t.*Bruna Exemplo Lima/) === 1, await conta(/Bruna Exemplo Lima/));
t('Carla já tem contrato gerado: não volta', await conta(/Carla Modelo Souza/) === 0); t('Amanda e Elisa não repetem', await conta(/Amanda Teste Prado/) === 1 && await conta(/Elisa Fulana Dias/) === 1); t('histórico antigo não é despejado', await conta(/Cliente Antiga/) === 0); t('resposta de antes da conexão não é despejada', await conta(/Joana Antes Conexao/) === 0);

console.log('\n2. Duas leituras ao mesmo tempo');
passa(20); const n0 = (await msgs()).length; planilhas[G].abas['Respostas Forms - Não alterar'].push(contrato('11/01/2027 09:15:00', 'Heloisa Nova Costa', 'Ivo', '30/01/2027', '15:00', '18:00', 'Rua Sete, 7 - Gávea'));
await Promise.all([chama('log', {}), chama('dia', {}), chama('log', {}), chama('dia', {})]); t('Heloisa entra uma vez só', await conta(/Heloisa Nova Costa/) === 1 && (await msgs()).length === n0 + 1, (await msgs()).length - n0);

console.log('\n3. Linha apagada na planilha (o defeito de hoje: contar linhas)');
passa(20); const F = planilhas[G].abas['Respostas Forms - Não alterar']; F.splice(3, 2); F.push(contrato('11/01/2027 09:40:00', 'Daniela Ficticia Reis', 'Duda', '22/01/2027', '15:00', '19:00', 'Av. Oito, 8 - Barra da Tijuca', 'Merci (médio)'));
await chama('log', {}); t('Daniela não se perde', await conta(/Daniela Ficticia Reis/) === 1);

console.log('\n4. Mesma linha repetida com outro ID');
passa(20); F.push([...elisa.slice(0, 16), 'LB0999']); await chama('log', {}); t('Elisa não aparece de novo', await conta(/Elisa Fulana Dias/) === 1);
console.log('\n5. Correção à mão na planilha');
passa(20); F[F.findIndex((l) => l[2] === 'Heloisa Nova Costa')][7] = 'Rua Sete, 77 - Gávea'; await chama('log', {}); t('corrigir a célula não gera resposta nova', await conta(/Heloisa Nova Costa/) === 1);
console.log('\n6. A mãe responde de novo com outro endereço');
passa(20); F.push(contrato('11/01/2027 10:30:00', 'Elisa Fulana Dias', 'Eva', '17/01/2027', '11:00', '15:00', 'Rua Nova, 44 - Botafogo')); await chama('log', {});
t('nova resposta chega', await conta(/\t.*Rua Nova, 44/) === 1); t('e diz o que mudou', await conta(/🔁 Elisa Fulana Dias respondeu de novo.*endereço da festa: Rua Nova, 44/) === 1, (await msgs()).slice(-2).map((m) => m.body.slice(0, 120)));

console.log('\n7. Ficha de recreação sozinha');
passa(20); planilhas[R].abas['Respostas ao formulário 1'].push(['11/01/2027 11:00:00', '25', '4 a 6', 'Sim', '12h', 'Dança das cadeiras', 'Sim', 'Sim', 'Sim', 'Corda, Pique', 'Não', 'Alergia a amendoim', 'Bruna Lima']);
await chama('log', {}); const fm = (await msgs()).find((m) => m.media?.name?.startsWith('Recreacao')); t('arquivo na conversa', !!fm, (await msgs()).slice(-3)); t('mensagem cita data e hora', /Bruna Lima pronta.*Sáb 16\/01 10h - 13h/.test(fm?.body || ''), fm?.body);
const zip = fm && await JSZip.loadAsync(s3.get('/balde/' + fm.media.obj)), xml = zip ? await zip.file('xl/worksheets/sheet1.xml').async('string') : ''; t('ficha traz endereço da festa e respostas', /Rua Dois, 20/.test(xml) && /Dança das cadeiras/.test(xml) && /Alergia a amendoim/.test(xml));
t('uma ficha só', (await msgs()).filter((m) => m.media?.name?.startsWith('Recreacao')).length === 1);

console.log('\n8. Painel com a planilha da semana passada');
let d = (await chama('dia', {})).j; t('avisa que a planilha é velha', d.planilha.velha === true && d.logAte === '2027-01-10', d.planilha); t('mesmo assim conhece as festas dos contratos', ['Amanda', 'Bruna', 'Carla', 'Elisa', 'Daniela', 'Heloisa'].every((n) => d.festas.some((f) => f.mae.startsWith(n))), d.festas.map((f) => f.mae));
t('não devolve CPF nem endereço residencial das mães', !JSON.stringify(d.festas).includes(amanda[3]) && !JSON.stringify(d.festas).includes('Rua da Casa')); t('equipe aprendida das mensagens', d.equipe.length === 3 && d.equipe.every((p) => p.cpf), d.equipe.map((p) => p.nome));

console.log('\n9. Bom dia de segunda, antes da planilha nova');
let bd = (await chama('bomdia', { enviar: false })).j.salas[0].previa; t('pede o link da planilha', /A planilha ligada terminou em 10\/01\. Cole aqui/.test(bd), bd); t('mostra as festas dos próximos 7 dias', /Sáb 16\/01 · Amanda/.test(bd) && /Dom 17\/01 · Elisa/.test(bd)); t('mensagens prontas no resumo', /Já deixei escrito.*\n• 4 pré-festas/.test(bd), bd);
t('não cobra contrato já gerado (arquivo mais antigo ou mais novo que a mensagem)', !/contrato de Amanda/.test(bd) && !/contrato de Carla/.test(bd)); t('cobra uma vez só o que falta', (bd.match(/contrato de Elisa/g) || []).length === 1 && (bd.match(/contrato de Bruna/g) || []).length === 1); t('ficha gerada não é cobrada', !/ficha de recreação de Bruna/.test(bd));

await msg(RC.join('\t') + '\n' + ['05/01/2027 10:00:00', '20', '5', 'Sim', '16h', 'Bola', 'Sim', 'Sim', 'Não', 'Corda', 'Não', '', 'Fabiana'].join('\t'), null, 'agente', Date.now() - 6 * 864e5); await msg(RC.join('\t') + '\n' + ['10/01/2027 10:00:00', '20', '5', 'Sim', '16h', 'Bola', 'Sim', 'Sim', 'Não', 'Corda', 'Não', '', 'Carla Souza'].join('\t'), null, 'agente', Date.now() - 864e5);
bd = (await chama('bomdia', { enviar: false })).j.salas[0].previa; t('ficha de festa que já passou não é cobrada; a da próxima é', !/ficha de recreação de Fabiana/.test(bd) && /ficha de recreação de Carla Souza/.test(bd), bd);
console.log('\n10. Colar o link da planilha nova na conversa');
await chama('send', { body: `segue a logística https://docs.google.com/spreadsheets/d/${B}/edit#gid=0`, dev: 'maria', sender: 'Maria' });
t('troca sozinha e avisa', await espera(async () => await conta(/🚚 Logística trocada para “Semana 11\/01 a 17\/01”: 3 festas, de 16\/01 a 17\/01\. 1 com pendência/) === 1), (await msgs()).at(-1).body);
d = (await chama('dia', {})).j; const de = (n) => d.festas.find((f) => f.mae.startsWith(n)); t('contrato e logística viram uma festa só', d.festas.filter((f) => f.data === '2027-01-16').length === 2 && de('Amanda').log && de('Amanda').contrato && /21/.test(de('Amanda').tel), d.festas.map((f) => [f.data, f.mae, f.log, f.contrato])); t('Elisa aparece como fora da planilha', de('Elisa') && !de('Elisa').log); t('semana passada continua guardada', d.festas.some((f) => f.mae === 'Fabiana Passada')); t('motoristas vêm das planilhas', d.motoristas.includes('Paula') && d.motoristas.includes('Tacilene') && !d.motoristas.some((m) => /lala|uber|\d/i.test(m)), d.motoristas);
console.log('\n11. Links que não devem trocar nada');
await chama('send', { body: `https://docs.google.com/spreadsheets/d/${C}/edit`, dev: 'maria', sender: 'Maria' }); await chama('send', { body: `https://docs.google.com/spreadsheets/d/${V}/edit`, dev: 'maria', sender: 'Maria' }); await new Promise((r) => setTimeout(r, 400));
t('outra planilha e semana antiga são ignoradas', JSON.parse((await db.query('SELECT v FROM kv WHERE k=$1', ['gs:' + SALA])).rows[0].v).id === B); await chama('send', { body: 'logística da semana https://docs.google.com/spreadsheets/d/naoexiste_naoexiste_naoexiste/edit', dev: 'maria', sender: 'Maria' }); t('link sem acesso explica o motivo', await espera(async () => await conta(/Não consegui abrir essa planilha/) === 1));

console.log('\n12. Previsão de chuva'); chuvaDe['2027-01-17'] = [70, 12]; relogio('2027-01-15T10:00:00Z'); d = (await chama('dia', {})).j; bd = (await chama('bomdia', { enviar: false })).j.salas[0].previa; t('avisa a festa com chuva e só ela', /Previsão de chuva:\n(• .*Elisa.*\n|• .*Carla.*70% de chance.*\n)+/.test(bd) && !/chance.*Amanda|Amanda.*chance/.test(bd), bd);
console.log('\n13. Envio do bom dia'); let e1 = (await chama('bomdia', { enviar: true })).j.salas[0], e2 = (await chama('bomdia', { enviar: true })).j.salas[0]; t('manda uma vez por dia', e1.enviado && e2.ja_enviado);

console.log('\n14. @agente'); const g0 = chamadas.gemini; await chama('send', { body: '@agente gerar contrato Daniela Reis', dev: 'maria', sender: 'Maria' }); t('acha a mãe na planilha', await espera(async () => await conta(/Achei a resposta de Daniela Ficticia Reis, festa 22\/01\/2027/) === 1), (await msgs()).at(-1).body); t('com o quadro para gerar', await conta(/\t.*Daniela Ficticia Reis/) === 2);
await chama('send', { body: '@agente faz o contrato da Zuleica', dev: 'maria', sender: 'Maria' }); t('diz quando não acha', await espera(async () => await conta(/Não achei resposta de “zuleica”/) === 1), (await msgs()).at(-1).body); await chama('send', { body: '@agente atualiza as planilhas', dev: 'maria', sender: 'Maria' }); t('relê quando pede', await espera(async () => await conta(/Li as planilhas agora/) === 1)); t('sem gastar IA', chamadas.gemini === g0);
const resp = async (q, re) => { await chama('send', { body: q, dev: 'maria', sender: 'Maria' }); return espera(async () => await conta(re) >= 1) };
t('lista as festas de amanhã sem IA', await resp('@agente quais festas temos amanhã?', /🎈 2 festas amanhã\n• sáb 16\/01 · 10h–13h · Bruna Exemplo Lima.*✓ pronta\n• sáb 16\/01 · 15h–18h · Amanda.*⚠️ falta liberação da mãe/), (await msgs()).at(-1).body); t('próxima semana', await resp('@agente que festas tem semana que vem', /🎈 1 festa de 18\/01 a 24\/01\n• sex 22\/01.*Daniela.*só no contrato/), (await msgs()).at(-1).body); t('por data', await resp('@agente tem festa dia 30?', /🎈 1 festa em 30\/01\n.*Heloisa/), (await msgs()).at(-1).body); t('nada disso foi para a IA', chamadas.gemini === g0);
await chama('send', { body: '@agente quem é a monitora da festa de amanhã?', dev: 'maria', sender: 'Maria' }); t('outras perguntas seguem para a IA', await espera(async () => chamadas.gemini === g0 + 1)); t('a IA não recebe os contratos', !/Elisa Fulana Dias|Heloisa/.test(chamadas.ultimoGemini.split('Últimas mensagens')[0]) && /Bruna Lima/.test(chamadas.ultimoGemini), chamadas.ultimoGemini.slice(0, 300));


console.log('\n15. Textos'); r = await chama('textos', { chave: 'saldo', texto: 'Oi {mae}, falta o restante!' }); t('guarda o texto dela', r.j.textos.saldo === 'Oi {mae}, falta o restante!'); r = await chama('textos', { chave: 'saldo', texto: '' }); t('vazio volta ao original', !r.j.textos.saldo); t('texto desconhecido é recusado', (await chama('textos', { chave: '__proto__', texto: 'x' })).s === 400);
console.log('\n16. Segurança'); t('chave errada não entra', (await chama('dia', {}, 'chave-errada-00000001')).s === 403); t('gatilho sem assinatura não roda', (await chama('sincroniza', {})).s === 403); t('nada foi chamado fora do previsto', chamadas.outras.length === 0, chamadas.outras);
console.log('\n17. Google fora do ar'); passa(30); planilhas[G].erro = 403; planilhas[B].erro = 500; const n1 = (await msgs()).length; r = await chama('dia', {}); t('painel continua abrindo com o que já tinha', r.s === 200 && r.j.festas.length > 4); t('e mostra o erro da planilha', !!r.j.planilha.erro, r.j.planilha); t('sem mensagem indevida', (await msgs()).length === n1); bd = (await chama('bomdia', { enviar: false })).j.salas[0].previa; t('bom dia avisa quais planilhas falharam', /Planilhas que não consegui ler:\n• Logística: .*\n• Dados para contrato: /.test(bd), bd);
planilhas[G].erro = null; planilhas[B].erro = null; passa(30); await chama('dia', {}); t('volta sozinho quando o Google volta', !JSON.parse((await db.query('SELECT v FROM kv WHERE k=$1', ['gs:' + SALA])).rows[0].v).erro);
console.log('\n18. Rotas antigas'); r = await chama('contratos', {}); t('/contratos traz a mais nova primeiro', r.s === 200 && r.j.rows[0].join().includes('Rua Nova, 44') && r.j.cab.length === 17, r.j.rows?.[0]); r = await chama('gsheet', {}); t('/gsheet mostra as ligações', r.j.planilhas.contratos.conectado && r.j.planilhas.logistica.nome === 'Semana 11/01 a 17/01'); r = await chama('gsheet', { tipo: 'contratos', link: `https://docs.google.com/spreadsheets/d/${G}/edit` }); t('religar a planilha não despeja o histórico', r.s === 200 && r.j.novas === 0, r.j);
console.log('\n18b. Arquivo oficial do contrato'); r = await chama('modelo', {}); t('sem o PDF oficial na sala, avisa em vez de desenhar outro', r.s === 404 && /falta o PDF oficial/.test(r.j.error), r);
s3.set('/balde/' + SALA + '/falso/x.pdf', Buffer.alloc(1901452, 32)); await msg('', { obj: SALA + '/falso/x.pdf', type: 'application/pdf', name: 'Contrato parecido.pdf', size: 1901452 }); r = await chama('modelo', {}); t('arquivo do mesmo tamanho, mas diferente, é recusado', r.s === 404); t('modelo exige a chave da sala', (await chama('modelo', {}, 'chave-errada-00000001')).s === 403);
console.log('\n19. Lote, formato e planilha vazia'); passa(30); const RR = planilhas[R].abas['Respostas ao formulário 1'], nr = (await msgs()).length; for (const l of RR.slice(1)) l[0] = l[0].replace(/^(\d+)\/(\d+)\/(\d+)/, '$3-$2-$1'); await chama('dia', {}); t('trocar o formato do carimbo não repete fichas', (await msgs()).length === nr, (await msgs()).slice(nr).map((m) => m.body.slice(0, 80)));
passa(30); const FF = planilhas[G].abas['Respostas Forms - Não alterar'], guarda = [...FF]; for (let i = 0; i < 30; i++) FF.push(contrato(`15/01/2027 09:${String(i).padStart(2, '0')}:00`, `Lote Pessoa ${String.fromCharCode(65 + i % 26)}${i}`, 'Kid', '20/03/2027', '15:00', '18:00', 'Rua Lote, 1 - Leme', 'Oui (pequeno)', 'N/A', { cpf: M.cpf(500000000 + i) })); await chama('dia', {}); t('lote de 30 mostra só 5 e avisa', await conta(/\t.*Lote Pessoa/) === 5 && await conta(/Entraram 30 respostas de uma vez/) === 1, await conta(/Lote Pessoa/)); passa(30); await chama('dia', {}); t('e não volta a mostrar', await conta(/\t.*Lote Pessoa/) === 5);
passa(30); planilhas[G].abas['Respostas Forms - Não alterar'] = [CT]; r = await chama('dia', {}); t('planilha vazia não apaga o que já se sabia', r.j.festas.some((f) => f.mae.startsWith('Heloisa'))); planilhas[G].abas['Respostas Forms - Não alterar'] = guarda;
r = await chama('gsheet', { tipo: 'contratos', desconectar: true }); t('desligar a planilha apaga a cópia', (await db.query("SELECT 1 FROM kv WHERE k IN ('fest:p-teste','vistos:contratos:p-teste','gscontratos:p-teste')")).rowCount === 0);
console.log(`\n${ok} certos, ${ruim} com problema`); await db.end(); process.exit(ruim ? 1 : 0);
