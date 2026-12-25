# MasterLeague — MKT Prosp

Plataforma para organizadores de torneios e campeonatos (futsal e outras
modalidades): inscrição de equipes por link/código, elenco e documentos dos
atletas, carteirinhas, tabela automática, resultados e artilharia.

**Modelo comercial:** plataforma por **R$ 299 em pagamento único** +
manutenção opcional do banco de dados por **R$ 50/mês** após a competição.
Venda pelo direct do Instagram [@mkt.prosp](https://www.instagram.com/mkt.prosp/).

## Estrutura do repositório

```
.
├── vendas/       Página de vendas (estática, autônoma) — R$ 299 + R$ 50/mês
├── plataforma/   Plataforma do organizador, das equipes e do público
├── gestao/       Painel do Aimoré: clientes, liberar/travar, pagamentos
├── shared/
│   ├── tournament.js               Gerador grupos + mata-mata (window.MLTournament)
│   ├── roster.js                   Limite de atletas por equipe (window.MLRoster)
│   ├── seed.js                     Estado de demonstração (window.PCSeed)
│   ├── store.js                    Camada de dados (window.PCStore)
│   └── firebase-config.example.js  Modelo da configuração do Firebase
├── firestore.rules   Regras de segurança do Firestore
├── storage.rules     Regras de segurança do Firebase Storage
├── firebase.json     Aponta as regras para o Firebase CLI
├── netlify.toml      Publicação no Netlify (raiz do repo, sem build)
└── package.json      npm run check = conferência de sintaxe dos JS
```

Sem framework e sem etapa de build: HTML, CSS e JavaScript puros.

## Como rodar a demonstração (sem Firebase)

Basta servir a pasta com qualquer servidor estático, por exemplo:

```bash
npx serve .
# ou
python3 -m http.server 8000
```

E abrir:

- `http://localhost:8000/vendas/` — página de vendas
- `http://localhost:8000/plataforma/` — plataforma (demo)
- `http://localhost:8000/gestao/` — painel de gestão (demo)

A plataforma abre com uma **abertura cinematográfica**: cartão quadrado
central de boas-vindas sobre os escudos dos times (zoom/fade 3D, pula com
toque e respeita `prefers-reduced-motion`), depois direto a **tela única
de credenciais**, com abas de perfil (sem etapa de pergunta):

- **Organizador** — Entrar com e-mail e senha; no primeiro acesso, Criar
  conta com nome, e-mail, senha e **código de ativação** (o
  `ORG-XXXX-XXXX-XXXX` gerado na Gestão e entregue após a venda), que
  vincula a conta ao cliente;
- **Treinador** — conta própria de treinador (criada com o código do
  elenco da equipe; vários treinadores por equipe) **ou** entrar só com o
  código do elenco de **6 caracteres** (ou link `?elenco=CODIGO`), sem conta; códigos longos antigos migram e continuam aceitos na transição, e no card da equipe o código fica **oculto** até tocar no olho ou enviar;
- **Administrador** — senha da Gestão MasterLeague (demo
  `admin123`; produção = Firebase Auth com claim admin);
- **Visitante** (link discreto) — tabela, jogos e artilharia públicos,
  sem login.

Com `shared/firebase-config.js` presente, Entrar/Criar conta usam o
**Firebase Auth** (e-mail/senha). Se ele estiver indisponível (rede,
domínio não autorizado, provedor desligado), o app cai para a **conta
local** de `shared/auth.js`: senha guardada só como hash SHA-256 com salt
(nunca texto puro) — é o fallback que faz o login funcionar no GitHub
Pages. Cliente **travado** na Gestão não cria conta, não entra e não
opera; **Liberar acesso** reativa. A Gestão mostra a conta vinculada de
cada cliente e tem **Desvincular conta** para ele criar outra.

No **modo demo**, os dados ficam no `localStorage` do navegador
(chave `pc_state_v2`) e nascem do seed: cliente **Liga Prime** (Robert
Almeida, venda paga), competição SUB9/SUB11/SUB15 na
Quadra Stochero (Alvorada/RS) com 9 equipes públicas, e a **Taça João Weren**
na Quadra Mayer com **simulação de 4 grupos + mata-mata** por categoria
(SUB9/SUB11; equipes de simulação marcadas com selo na tela). O campo
**Organograma** (visitante e organizador) mostra os grupos com tabela e
jogos e a chave das quartas/semifinais/final com placeholder **1º A**,
**Vencedor QF1**… até classificar. O organizador gera o mesmo formato em
qualquer competição em **Jogos → Gerar grupos + mata-mata**
(`shared/tournament.js`). Clicar num escudo abre a escalação daquela equipe
já filtrada pela categoria dela. Atletas, documentos, jogos e gols do
seed são **fictícios** (marcados `demo`), só para tabela e artilharia
funcionarem. Para zerar a demo, apague o `localStorage` do site no navegador.

Login da gestão na demo: senha **`admin123`** (trocável em `gestao/app.js`,
constante `SENHA_DEMO`). É só uma trava de tela da demonstração — em produção
vale o Firebase Auth (ver abaixo).

## Passo a passo para colocar no ar

### 1. Criar o repositório no GitHub e enviar o código

1. No GitHub, crie um repositório novo (ex.: `plataforma-competicoes`),
   **sem** README/licença automáticos.
2. Na pasta do projeto, no seu computador:

```bash
git init
git add .
git commit -m "MasterLeague — primeira versão"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/plataforma-competicoes.git
git push -u origin main
```

### 2. Criar o projeto no Firebase

1. Acesse o [Firebase Console](https://console.firebase.google.com/) e crie
   um projeto (ex.: `plataforma-competicoes`).
2. **Authentication** → *Get started* → ative o provedor **E-mail/senha**
   (é por ele que administrador e organizadores entram em produção).
3. **Firestore Database** → *Create database* → modo **produção** → escolha a
   região (ex.: `southamerica-east1`, São Paulo).
4. **Storage** → *Get started* → modo **produção**.
5. Em **Configurações do projeto → Seus apps**, adicione um app **Web**
   (`</>`) e copie o objeto `firebaseConfig` que o console mostra.

### 3. Publicar as regras de segurança

As regras já estão prontas em `firestore.rules` e `storage.rules`. Duas formas:

- **Pelo console:** Firestore → aba *Rules* → cole o conteúdo de
  `firestore.rules` → *Publish*. Storage → aba *Rules* → cole
  `storage.rules` → *Publish*.
- **Pela linha de comando** (recomendado, fica versionado):

```bash
npm install -g firebase-tools
firebase login
firebase use --add        # selecione o projeto criado
firebase deploy --only firestore:rules,storage
```

Resumo das regras: administrador (claim `admin == true`) pode tudo;
organizador autenticado só acessa os documentos com o `clientId` dele
(conferido pelo `authUid` gravado no cadastro do cliente) e só grava se
estiver **ativo**; o público lê apenas competições, equipes, jogos e eventos
marcados `public == true`. **Atletas e documentos nunca são públicos.**

### 4. Ligar o site ao Firebase

1. Copie `shared/firebase-config.example.js` para
   **`shared/firebase-config.js`**.
2. No arquivo novo, troque `null` pelo `firebaseConfig` copiado no passo 2.5:

```js
window.PC_FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "plataforma-competicoes.firebaseapp.com",
  projectId: "plataforma-competicoes",
  storageBucket: "plataforma-competicoes.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:xxxxxxxxxxxxxxxxxxxxxx"
};
```

3. As páginas carregam `shared/firebase-config.js` antes de `shared/store.js`.
   Com a configuração válida, o `PCStore` passa a usar Firestore + Storage
   (o selo no painel de gestão muda para “Firebase conectado”). Sem o arquivo
   (ou com `null`), tudo continua em modo demo no navegador.

> A `apiKey` de app Web do Firebase **não é segredo** — ela só identifica o
> projeto, então `shared/firebase-config.js` pode ir para o GitHub (é assim
> que o Netlify recebe a configuração). Quem protege os dados são as regras.
> Nunca commite chave de conta de serviço (`*service-account*.json` já está
> no `.gitignore`).

Na primeira abertura com o Firestore vazio, a tela mostra o seed de
demonstração; os dados só são gravados no banco no primeiro salvamento
(ex.: salvar qualquer cliente no painel de gestão grava o estado inteiro).

### 5. Publicar no Netlify a partir do GitHub

1. No [Netlify](https://app.netlify.com/), **Add new site → Import an
   existing project → GitHub** e escolha o repositório.
2. Configuração de build: **build command vazio** e **publish directory `.`**
   (já está no `netlify.toml`, o Netlify lê sozinho).
3. *Deploy site*. A raiz `/` redireciona para `/vendas/`; os atalhos
   `/plataforma`, `/gestao` e `/vendas` (sem barra) também funcionam.
4. (Opcional) Em *Domain settings*, conecte o domínio próprio.

Daí em diante, **toda alteração feita aqui e enviada com `git push` é
replicada automaticamente** no site pelo Netlify (deploy a cada commit na
branch `main`). Não edite arquivos direto no Netlify.

### 6. Criar o administrador (claim `admin == true`)

O painel de gestão em produção deve ser acessado com login do Firebase Auth
de um usuário com a custom claim `admin: true` — é essa claim que as regras
conferem. Custom claim só se grava com o Admin SDK (servidor ou sua máquina),
nunca pelo navegador:

1. Firebase Console → Authentication → *Add user*: crie seu usuário
   (e-mail e senha do Aimoré) e copie o **UID**.
2. Na sua máquina, baixe a chave de conta de serviço (Configurações do
   projeto → Contas de serviço → *Gerar nova chave privada*) e rode, **fora
   deste repositório**:

```bash
npm install firebase-admin
GOOGLE_APPLICATION_CREDENTIALS=/caminho/para/a-chave.json node -e "
const admin = require('firebase-admin');
admin.initializeApp();
admin.auth().setCustomUserClaims('COLE-O-UID-AQUI', { admin: true })
  .then(() => console.log('admin ok'));
"
```

3. Saia e entre de novo no app para o token novo valer. Guarde a chave de
   conta de serviço fora do GitHub — ela dá acesso total ao projeto.

Para cada **organizador** em produção: crie o usuário dele no Authentication,
copie o UID e cole no campo “UID do Firebase Auth” do cadastro do cliente no
painel de gestão. É esse `authUid` que amarra o login aos dados dele nas
regras.

> **Limitação conhecida — código de acesso:** o código do organizador
> (`ORG-XXXX-XXXX-XXXX`) e o código de elenco das equipes são ótimos para a
> demonstração e para identificar quem é quem, mas código digitado no
> navegador **não é autenticação**: com as regras atuais, quem só tem o
> código não lê nem grava nada além do conteúdo público. O caminho de
> produção é uma **Cloud Function** que recebe o código, valida no servidor
> (com limite de tentativas) e devolve um *custom token* do Firebase Auth
> com claims (`clientId`, `teamId`), que as regras passam a conferir.
> Nunca libere a leitura da coleção `clients` para o público só para
> conferir o código no navegador — isso exporia os códigos de todos.

## Fluxo comercial no dia a dia

1. **Venda:** o organizador chama no direct do [@mkt.prosp](https://www.instagram.com/mkt.prosp/),
   fecha os **R$ 299** (pagamento único).
2. **Cadastro e liberação:** no painel `/gestao/`, clique em **Novo cliente**,
   preencha nome, responsável e contato — o código `ORG-XXXX-XXXX-XXXX` já
   vem gerado (botão *Gerar* cria outro; *Copiar código* copia para enviar).
   Deixe **liberado (ativo)** e registre a venda com o botão
   **Registrar venda paga (R$ 299)**.
3. **Entrega:** envie ao organizador o link da plataforma e o **código de
   ativação** dele. Na tela inicial ele toca em **Criar conta**, informa
   nome, e-mail, cria a senha e digita o código — a conta fica vinculada
   ao cadastro dele e ele já entra na área do organizador. Depois disso,
   o acesso é sempre e-mail + senha. Ele cadastra a competição, as
   equipes recebem códigos de elenco e o público acompanha tabela, jogos
   e artilharia sem login.
4. **Trava:** se precisar suspender um cliente (inadimplência, fim do
   contrato), botão **Travar acesso**. Cliente travado **não opera na
   plataforma** — nas regras do Firebase ele nem consegue gravar. O botão
   **Liberar acesso** reativa na hora.
5. **Manutenção (opcional, R$ 50/mês):** após a competição, se o cliente
   quiser manter o banco de dados (equipes, atletas, documentos, histórico),
   registre com **Registrar manutenção paga (R$ 50)** — o painel grava no
   histórico de pagamentos e joga o vencimento para o mês seguinte. O
   dashboard mostra recebido de vendas e de manutenção separados, e a lista
   de **Pendências** aponta venda pendente, manutenção vencendo/vencida e
   cliente travado.
6. **Backup:** botão **Exportar backup JSON** baixa o estado inteiro;
   **Importar backup** restaura (substitui tudo — use com cuidado).

## Contrato de dados (`shared/`)

`window.PCSeed()` devolve o estado de demonstração. `window.PCStore` expõe:

```js
PCStore.mode                 // 'demo' | 'firebase'
PCStore.load()               // Promise<state>
PCStore.save(state)          // Promise<void> — upsert de tudo, apaga removidos
PCStore.upload(path, file)   // Promise<url> — Storage, ou data URL na demo
```

Estado: `{ clients, competitions, teams, schools, players, documents,
matches, events, payments }` — cada item tem `id` (que vira o id do documento
no Firestore) e, quando pertence a um organizador, `clientId`. Detalhe dos
campos no cabeçalho de `shared/seed.js`. Convenção de caminhos no Storage:
`logos/{clientId}/...` (leitura pública), `fotos/{clientId}/...` e
`documentos/{clientId}/...` (privados).

## Conferência rápida

```bash
npm run check   # node --check em todos os JavaScript do projeto
```

## Segurança e dados de menores

- Nunca use imagem ou documento de atleta menor de idade sem autorização dos
  responsáveis; fotos e documentos ficam em coleções/caminhos privados.
- O seed só contém dados fictícios marcados `demo`.
- Senha da demo (`admin123`) e códigos `ORG-DEMO-2026` / `MLDE**` (legado `EQUIPE-DEMO-*`) são
  de demonstração: troque/regeneres antes de qualquer uso real.


## Limite de atletas e fechar elenco

- Cada competição tem **limite de atletas por equipe** configurável pelo organizador (padrão **15**). A interface mostra o contador `X/15`, avisa quando restam até 2 vagas e bloqueia novo cadastro (equipe ou organizador) ao atingir o limite. Editar atleta já inscrito na mesma equipe continua permitido; reduzir o limite não apaga atletas, só bloqueia novos até regularizar.
- **Fechar elenco**: a equipe não consegue adicionar nem editar atletas até o organizador reabrir; consulta de tabela, jogos e artilharia continua liberada.


## Código do elenco, tema e escalação completa

- Código do elenco novo tem **6 caracteres**; equipes antigas são migradas automaticamente e o código longo anterior continua aceito na transição (`legacyAccessCodes`). Regenerar o código invalida o anterior e o legado. No gerenciamento, código e link ficam ocultos (`••••••`) até o organizador tocar em **Mostrar** ou enviar/copiar.
- **4 temas videogame completos** (`shared/themes.js` + `shared/themes.css`), com seletor visual de prévia no topo da plataforma e escolha salva no aparelho (vale também para gestão e vendas): **Arcade 2002** (botões inclinados, fonte condensada, listas compactas), **Neon Arena** (vidro neon, botões arredondados, respiro generoso), **Estádio Realista** (claro, fonte clássica, leitura confortável) e **Retrô Pixel** (quadrado, fonte de terminal, sombra pixelada). Cada tema muda cores, fonte, botões, cards, menu, tabela, fundo de bolas e densidade das informações, com transição 3D na troca e contraste acessível. Ambientes antigos só de cor migram automaticamente para o tema completo mais próximo.
- A escalação usa **quadra de futsal** com titulares posicionados e todo o restante do elenco logo abaixo em botões menores. No placar ao vivo, titulares, reservas e atletas a definir aparecem separados e todos registram gol, cartão, falta ou craque em um clique.
