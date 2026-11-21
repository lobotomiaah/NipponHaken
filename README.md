# Nippon Hakken v4 — Vercel + PostgreSQL + Blob

Blog sobre cultura japonesa, com editor protegido por login, capa, galerias e fotos entre parágrafos. Também inclui **Cultura Pop** (Anime e Mangá, Jogos, VTubers e Música). **Esta edição foi adaptada para a Vercel**: não usa SQLite nem a pasta local `uploads/` em produção.

## Cultura Pop — novidade

Uma nova categoria principal **Cultura Pop** aparece no menu, nos filtros de matérias e na página inicial. Na página Cultura Pop existem quatro filtros independentes: **Anime e Mangá**, **Jogos**, **VTubers** e **Música**.

Para publicar uma matéria, acesse `/#admin`, escolha **Cultura Pop** no campo Categoria e selecione uma Subcategoria. Para as outras quatro categorias, o campo de subcategoria não aparece. Os artigos anteriores e suas capas continuam iguais.

**IMPORTANTE — Migração do banco Neon existente:** antes de colocar esta versão do código em produção, rode **`npm run setup` com a `.env.local` apontando para o banco de Production**. O comando executa `ALTER TABLE articles ADD COLUMN IF NOT EXISTS subcategory text NOT NULL DEFAULT ''`, preservando as matérias, fotos e usuários existentes. Se o novo código for publicado antes dessa migração, a API poderá apresentar HTTP 500 até o comando ser executado.

**Se a Vercel publicar a branch `main` e você trabalhar em `apresentação_site`:** envie as mudanças para `apresentação_site` e faça Pull Request para `main`. Não basta fazer `git push` para uma branch que a Vercel não publica em Production.

Não é necessário gerar tokens novos, recriar administradores, nem apagar ou recriar o banco Neon/Blob. Essa alteração não publica artigos de Cultura Pop automaticamente; as quatro subcategorias ficam disponíveis para quando você criar matérias.

## Arquitetura

| Parte | Onde funciona |
|---|---|
| Site HTML/CSS/JavaScript | CDN da Vercel (`public/`) |
| API Express + Node.js | Vercel Function (`server.js`, export default) |
| Matérias, contas, sessões, controle de login | PostgreSQL (recomendado: Neon) |
| Arquivos de foto | Vercel Blob **público** |

- A interface visual foi mantida a partir da versão v3.
- API do editor: `/api/articles`, `/api/session`, `/api/login`, `/api/logout`.
- Imagens: navegador → Vercel Blob, autorizado em `/api/uploads/handle` após login. Limite de 8 MiB por imagem.
- Na matéria, imagens são armazenadas como links HTTPS específicos ao armazenamento. **Não compartilhe fotos privadas**: os arquivos são públicos.

## Publicar na Vercel (passo a passo)

### 1. Preparar repositório

1. Extraia este ZIP. Abra a pasta **`nippon_hakken_vercel`** no VS Code.
2. Instale Node.js **22 ou superior**.
3. No terminal, dentro da pasta, execute `npm install` (é necessário instalar as dependências nesta versão).
4. Envie os arquivos da pasta a um repositório GitHub, **sem** `.env.local` (já ignorado por `.gitignore`).
5. Na Vercel, use **Add New → Project → Import Git Repository** e escolha o repositório. Mantenha a raiz do projeto como Root Directory. Não selecione uma pasta `public` como raiz.
6. Em **Settings → General** escolha uma versão suportada do Node.js (recomendado Node.js 22 ou 24). O projeto tem Express autodetectado. O `npm install` compila o JavaScript público por meio de `postinstall`; também há `npm run build` para recompilar manualmente.

### 2. Criar o banco PostgreSQL

1. Crie um banco PostgreSQL no [Neon](https://neon.com) ou no marketplace Storage da Vercel com integração Neon.
2. Copie a string de conexão completa e guarde na variável **`DATABASE_URL`** na Vercel, em **Settings → Environment Variables**.
3. Não coloque essa string de conexão nos arquivos públicos, HTML ou no repositório.

### 3. Criar o Vercel Blob

1. Na área **Storage**, crie ou conecte um **Vercel Blob Public**. Fotos publicadas devem ter URL pública.
2. Ative **Add a read-write token env var** na conexão. Este projeto usa `BLOB_READ_WRITE_TOKEN` para autorizar uploads; **não** exponha esse token ao navegador.
3. Confirme que a conexão criou `BLOB_STORE_ID` e `BLOB_READ_WRITE_TOKEN` nos ambientes necessários. O código valida o domínio do Blob com `BLOB_STORE_ID` para evitar URLs arbitrárias.
4. Se usar o ambiente de desenvolvimento local, conecte o store também ao ambiente **Development** (na aba Projects da store).

### 4. Configurar a origem do seu site

Na Vercel, crie a variável **`PUBLIC_ORIGIN`** (sem barra final) com o domínio que os leitores abrirão. Exemplo:

```text
PUBLIC_ORIGIN=https://nippon-hakken.vercel.app
```

O domínio acima é **apenas um exemplo**; substitua pelo URL real do seu deployment. `PUBLIC_ORIGIN` é checado ao fazer login, criar matérias ou autorizar imagens para reduzir ataques CSRF. Use um endereço **estável de produção**. Se acessar uma URL de Preview diferente, as operações de edição não funcionarão até configurar a origem correspondente em ambiente isolado.

### 5. Inicializar banco e criar seu administrador

Crie um arquivo **`.env.local`** na pasta do projeto com as variáveis necessárias. Você pode usar `vercel link` + `vercel env pull .env.local` após conectar o projeto; ajuste `PUBLIC_ORIGIN` local para `http://localhost:3000`.

Exemplo sem valores reais (NÃO copie credenciais de prints nem publique esse arquivo):

```dotenv
DATABASE_URL=postgresql://...
BLOB_STORE_ID=...
BLOB_READ_WRITE_TOKEN=...
PUBLIC_ORIGIN=http://localhost:3000
PORT=3000
```

No terminal, execute:

```bash
npm run setup
npm run admin
```

- `setup` cria as tabelas e insere os oito artigos iniciais **sem sobrescrever matérias já existentes**. Pode ser repetido.
- `admin` pergunta seu nome de usuário e sua senha, com no mínimo 12 caracteres, sem mostrar a senha na tela. A senha é armazenada com hash `scrypt` e salt aleatório no banco. Não existe senha padrão.
- Execute esses comandos **fora do build/deploy**, no computador com acesso autorizado ao banco; não rode `npm run admin` como etapa automática de deployment.

### 6. Publicar ou republicar

Volte ao projeto na Vercel e faça um **Redeploy** após preencher as variáveis. Abra o site pelo domínio configurado, e então `/#admin` para entrar no editor.

Ao alterar código no GitHub, a Vercel poderá realizar novos deploys. Os artigos e fotos continuarão no banco/Blob, não no filesystem da Function.

## Executar localmente

Com `.env.local` preenchido (e banco e Blob criados):

```bash
npm install
npm run setup
npm run admin
npm run build
npm run dev
```

Abra `http://localhost:3000`. Não use a porta 5500 do Live Server; esta versão depende do Express para login e API.

Sempre que modificar `src/client.js`, execute `npm run build` novamente antes de atualizar a página. O arquivo gerado é `public/js/script.js`.

### Estrutura de arquivos

```text
nippon_hakken_vercel/
├── server.js                   # Express, autenticação, upload com autorização
├── store.js                    # PostgreSQL Neon, sessões, matérias e limites
├── security.js                 # Scrypt, hashing e IDs aleatórios
├── validation.js               # Validação de conteúdo e URLs do Blob
├── seed.json                   # Matérias iniciais
├── src/client.js               # Interface editável, compilada por esbuild
├── public/
│   ├── index.html
│   ├── css/style.css
│   └── js/script.js            # Gerado por npm run build
├── scripts/setup.js            # Cria tabelas + seeds
├── scripts/create-admin.js     # Cria/atualiza administrador
├── scripts/migrate-v3.js       # Migração opcional de SQLite e uploads antigos
├── tests/
├── package.json
├── vercel.json                 # Cabeçalhos HTTP e CSP
└── .env.example
```

## Como criar e editar matérias

Abra `/#admin`, faça login, preencha título, categoria, resumo, texto, fontes. A capa é opcional. Selecione várias imagens em **Galeria de imagens** e clique em **Inserir no texto** na foto desejada para adicionar a imagem no cursor do editor. As galerias aparecem ao fim do artigo.

As fotos precisam ser JPG, PNG ou WebP com até 8 MiB e 32 megapixels. O navegador tenta decodificar a foto antes de iniciar o envio; o token de upload restringe tamanho e MIME; antes de salvar o artigo, o servidor usa `head()` para confirmar que as imagens existem no Blob correto e têm tamanho/MIME esperados. Isso não equivale a um antivírus ou a uma análise completa dos bytes.

O erro antigo com URLs `blob:`/`localStorage` é evitado pelo novo fluxo: as imagens publicadas são hospedadas no Blob. Se a foto selecionada estiver corrompida, o navegador continuará indicando que ela não pode ser aberta.

## Migração opcional da v3 (artigos + fotos)

Se você **já escreveu artigos na v3**, preserve sua pasta original (com `data/nippon.sqlite` e `uploads/`). Depois de executar `npm run setup`, você pode importar matérias com as mesmas imagens:

```powershell
npm run migrate:v3 -- "C:\caminho\nippon_hakken_v3"
```

No Linux, passe o caminho absoluto da pasta. O script copia as fotos locais ao Blob e ajusta capas, galerias e marcadores de imagem dentro do texto. Faz `upsert` pelo ID: **se já houver um artigo com o mesmo ID, o artigo do banco será sobrescrito**. Tire backup do banco antes de rodar a migração e confira o resultado antes de apagar os dados locais.

Se você só tem um **JSON exportado da v3**, também pode importá-lo no painel, porém o JSON antigo normalmente armazena caminhos `/media/...` e não contém os arquivos de imagem. Portanto, **as imagens antigas não podem ser recuperadas somente a partir desse JSON**. Para migrar as fotos de verdade, use o comando com a pasta original da v3.

## Segurança e limitações

- As senhas nunca são enviadas aos visitantes e são armazenadas com **scrypt** e salt.
- Sessões persistidas no PostgreSQL; cookie `HttpOnly`, `SameSite=Strict`, com `Secure` e prefixo `__Host-` no modo produção.
- As rotas de edição e geração de tokens de upload exigem login e verificação de origem + CSRF. O callback externo do Blob usa verificação de assinatura feita pelo SDK.
- Login limitado por IP + nome de usuário via banco, não em memória local da Function. Controles adicionais no Vercel Firewall são recomendados.
- SQL parametrizado pelo driver Neon; campos e URLs de imagem são validados; cabeçalhos CSP e de segurança no `vercel.json`.
- **As imagens enviadas são públicas.** A exclusão de matérias não apaga automaticamente as imagens do Blob. Para gerenciamento/limpeza de arquivos órfãos, use o painel Blob ou crie um processo de remoção verificado.
- Os ambientes Preview devem usar banco e Blob separados, ou ficar sem permissões de escrita, para evitar publicar conteúdo de testes no site principal.
- **Não é garantia de invulnerabilidade.** Antes de divulgar o site, revise domínios, permissões da Vercel, limites de gasto e logs.
- A seção de newsletter foi removida; o blog não coleta e-mails de inscrição.

## Testes

```bash
npm test
```

Há testes automatizados das funções de validação, URLs, hashes e estrutura básica dos artigos. Os testes de ponta a ponta **exigem credenciais reais de PostgreSQL e Blob**, que não estão incluídas neste ZIP. A integração real com a sua conta Vercel não foi executada aqui.

**Referências:**
- https://vercel.com/docs/frameworks/backend/express
- https://vercel.com/docs/vercel-blob/client-upload
- https://vercel.com/docs/vercel-blob/server-upload
- https://neon.com/docs/serverless/serverless-driver

## Matérias longas (200 mil caracteres)

O campo **Texto** do painel editorial permite agora até **200.000 caracteres** (antes eram 30.000), com contador visível. **Título** continua limitado a 180, **resumo** a 500, e **referências** a 10.000 caracteres. Para um texto como a matéria sobre o Sengoku, com aproximadamente 31 mil caracteres, não é preciso dividi-lo.

- O limite do backend em `validation.js` foi atualizado para acompanhar o editor em `src/client.js`.
- O Express aceita até **2 MiB de JSON** nas rotas de criação e atualização de artigos. Login e demais rotas continuam limitados a 64 KiB.
- A coluna `articles.body` já é do tipo PostgreSQL `text`, portanto **não é necessário rodar `npm run setup` ou migrar o banco** para aumentar o limite.
- Ao editar `src/client.js`, execute `npm run build` para atualizar `public/js/script.js` (já incluído neste ZIP).
- Se tentou colar um texto longo na versão anterior, cole-o novamente depois da atualização: o navegador pode ter cortado o conteúdo no limite antigo de 30 mil caracteres.
- A API atual envia os textos completos na listagem de artigos. Em um blog com **muitas** matérias enormes, a resposta da listagem poderá ultrapassar os limites de tamanho da plataforma. Nesse caso, o passo seguinte é paginar artigos e carregar o texto completo somente na página de cada matéria.
