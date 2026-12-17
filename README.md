# Porta

Chat privado por link/QR entre aparelhos (iPad, desktop, celular) — sem número, sem cadastro.

- **Página:** `index.html` (GitHub Pages)
- **API:** `api/porta-api.mjs` — roda numa Neon Function, que baixa este arquivo ao iniciar. Fonte legível em `api/source.mjs`.
- **Banco / tempo real / arquivos:** Neon (Postgres + Realtime + Object Storage), projeto `ponte-chat` (organização Bernardo no Neon, transferido da Valverd's em 17/12/2026).

Cada sala é `#sala.chave` no fim do link. Quem tem o link (ou o QR) entra. Para cortar acesso, crie uma sala nova.

Nenhum segredo fica neste repositório: as credenciais estão só nas variáveis da Function no Neon.

> Atualizar a API: editar `api/source.mjs`, gerar `api/porta-api.mjs` com esbuild e dar push. A Function pega a versão nova quando reinicia.

> Publicar mudanças: `./publicar.sh "mensagem"` — troca a versão em `index.html` e `version.json`; quem estiver com a Porta aberta recebe a atualização sozinho.

> A Function do Neon carrega a API de um commit fixo (variável `APP_SRC` com o hash do commit), para não pegar versão velha do cache do GitHub. Ao mudar `api/`, publique e troque o hash em `APP_SRC`.

> Leitura de print (Acervo): rota `/ia` da API. A chave do Google fica só na variável `GEMINI_API_KEY` da Function — nunca no repositório nem no app. Limite de 60 leituras por sala por dia.
