# Roteiro dos painéis (o que precisa de clique humano)

O código, o banco, as funções e o deploy estão no repositório. Faltam só as contas e as chaves, que não podem passar pelo chat nem ficar no repositório. Cada bloco tem até 5 passos.

## 1. Ligar o GitHub Pages (1 min)

1. Abra https://github.com/marcelohpsilva/healthypeople/settings/pages
2. Em **Build and deployment → Source**, escolha **GitHub Actions**.
3. Abra https://github.com/marcelohpsilva/healthypeople/actions, escolha **Testar e publicar no GitHub Pages** e clique em **Run workflow**.
4. Em ~2 min o app abre em https://marcelohpsilva.github.io/healthypeople/ no **modo prévia** (dados só no aparelho, sem login real).

## 2. Criar o projeto no Supabase (5 min)

1. Entre em https://supabase.com/dashboard e clique em **New project**. Nome: `healthypeople`. Região: **Canada (Central)**. Plano: **Free**.
2. Crie uma senha forte para o banco e **guarde-a** (vai virar o segredo `SUPABASE_DB_PASSWORD`).
3. Em **Project Settings → API**, copie a **Project URL** e a chave **anon public**.
4. Em **Project Settings → General**, copie o **Reference ID** (o `SUPABASE_PROJECT_REF`).
5. Em https://supabase.com/dashboard/account/tokens, gere um **Access token** (o `SUPABASE_ACCESS_TOKEN`).

## 3. Login por código no email (3 min)

O workflow **Configurar login do Supabase** faz a configuração pela API: endereço do app, código de 6 dígitos e o texto do email. No plano grátis, o Supabase só deixa mudar o texto do email com um envio próprio (SMTP), então o envio passa pelo Gmail:

1. Crie uma senha de app do Google em https://myaccount.google.com/apppasswords (exige a verificação em 2 etapas ligada). Nome: `Healthy People`. Copie a senha de 16 letras.
2. No GitHub, crie os secrets `SMTP_USER` (o seu endereço do Gmail) e `SMTP_PASSWORD` (a senha de app, sem espaços).
3. Rode o workflow **Configurar login do Supabase** em Actions. Ele mostra `email_tem_codigo: true` quando terminar.

O envio pelo Gmail também libera o login dos amigos: o envio padrão do Supabase só manda email para os membros do projeto.

## 4. Chave do Gemini (2 min)

1. Abra https://aistudio.google.com/apikey e clique em **Create API key** (plano gratuito).
2. Copie a chave. Ela vai **só** para o segredo do GitHub `GEMINI_API_KEY` e, pelo workflow, para os segredos do Supabase. Nunca para o app nem para o chat.

## 5. Cadastrar segredos e variáveis no GitHub (3 min)

Abra https://github.com/marcelohpsilva/healthypeople/settings/secrets/actions

**Secrets** (aba *Secrets*, botão *New repository secret*):

| Nome | Valor |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | token do passo 2.5 |
| `SUPABASE_PROJECT_REF` | Reference ID do passo 2.4 |
| `SUPABASE_DB_PASSWORD` | senha do banco do passo 2.2 |
| `GEMINI_API_KEY` | chave do passo 4 |

**Variables** (aba *Variables*, botão *New repository variable*):

| Nome | Valor |
|---|---|
| `SUPABASE_URL` | Project URL do passo 2.3 |
| `SUPABASE_ANON_KEY` | chave anon public do passo 2.3 (é pública, a RLS protege os dados) |
| `SHORTCUT_URL` | link do iCloud do atalho (depois do passo 7) |

## 6. Publicar tudo (2 min)

1. Em https://github.com/marcelohpsilva/healthypeople/actions, rode **Publicar banco e funções no Supabase** (cria as tabelas, a RLS, os pratos, o bucket do avatar e as 3 funções).
2. Depois rode **Testar e publicar no GitHub Pages**. O selo "MODO PRÉVIA" some e o login passa a ser de verdade.
3. O workflow **Manter o Supabase acordado** roda sozinho todo dia.

## 7. No iPhone

1. Abra https://marcelohpsilva.github.io/healthypeople/ no Safari, entre com o código do email e siga o passo a passo para instalar na tela inicial.
2. Monte o atalho "Sincronizar Saúde" seguindo [atalho-saude.md](atalho-saude.md). Depois compartilhe o atalho (**Compartilhar → Copiar link do iCloud**) e salve o link na variável `SHORTCUT_URL`. Assim os amigos instalam com um toque.
3. Faça os testes de [premissas.md](premissas.md) pelo **Perfil → Laboratório**.
