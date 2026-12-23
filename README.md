# Porta

Chat privado por link/QR entre aparelhos (iPad, desktop, celular) — sem número, sem cadastro.

- **Página:** `index.html` (GitHub Pages)
- **API:** `api/porta-api.mjs` — roda numa Neon Function, que baixa este arquivo ao iniciar. Fonte legível em `api/source.mjs`.
- **Banco / tempo real / arquivos:** Neon (Postgres + Realtime + Object Storage), projeto `ponte-chat` (organização Bernardo no Neon, transferido da Valverd's em 17/12/2026).

Cada sala é `#sala.chave` no fim do link. Quem tem o link (ou o QR) entra. Para cortar acesso, crie uma sala nova.

Nenhum segredo fica neste repositório: as credenciais estão só nas variáveis da Function no Neon.

> Atualizar a API: editar `api/source.mjs` (e `docs.js` / `rotinas.js`, usados pela página e pelo servidor), depois `cd api && npm i && npm run build` e publicar. Os testes (`npm run teste`) usam planilhas, relógio e banco de mentira; precisam de um Postgres local na porta 55432.

> **Como a rotina se move sozinha:** o gatilho `leitura-planilhas` chama `/sincroniza` a cada meia hora, das 7h às 20h30. Resposta nova de formulário vira mensagem na sala (controle por resposta, não por número de linhas), a ficha de recreação sai pronta e a previsão de chuva é atualizada. O gatilho `bom-dia-6h` chama `/bomdia`. `rotinas.js` junta contratos e logística e escreve a mensagem de cada tarefa do Trello; a Porta nunca envia nada para mães ou equipe, só deixa pronto.

> **Contrato:** `contrato.js` escreve em cima do PDF oficial da empresa, que fica só no armazenamento privado da sala (rota `/modelo`, conferido por sha256). O fundo, as cláusulas e a assinatura são os do arquivo oficial; não existe contrato desenhado pelo código. Se o modelo mudar, é preciso conferir as zonas de `ZONAS` e o `ESPERADO`.

> **Logística da semana:** colar na conversa o link da planilha nova (com a aba "Logística") troca a planilha ligada.

> Publicar mudanças: `./publicar.sh "mensagem"` — troca a versão em `index.html` e `version.json`; quem estiver com a Porta aberta recebe a atualização sozinho.

> A Function do Neon carrega a API de um commit fixo (variável `APP_SRC` com o hash do commit), para não pegar versão velha do cache do GitHub. Ao mudar `api/`, publique e troque o hash em `APP_SRC`.

> Leitura de print (Acervo): rota `/ia` da API. A chave do Google fica só na variável `GEMINI_API_KEY` da Function — nunca no repositório nem no app. Limite de 60 leituras por sala por dia.
