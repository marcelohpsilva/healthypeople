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

1. **Authentication → URL Configuration**: Site URL = `https://marcelohpsilva.github.io/healthypeople/`.
2. **Authentication → Email Templates → Magic Link**: troque o corpo por:
   ```html
   <h2>Seu código do Healthy People</h2>
   <p>Digite este código no app:</p>
   <p style="font-size:32px;letter-spacing:8px"><b>{{ .Token }}</b></p>
   <p>Ele vale por 1 hora. Se não foi você, ignore este email.</p>
   ```
   Faça o mesmo em **Confirm signup** (o primeiro login de cada pessoa usa esse modelo).
3. **Importante, envio de email:** o email padrão do Supabase só envia para membros do projeto e tem limite de poucos emails por hora. Para os amigos entrarem, configure um SMTP grátis em **Authentication → Emails → SMTP Settings**. O mais simples é o Gmail:
   - crie uma senha de app em https://myaccount.google.com/apppasswords (exige verificação em 2 etapas);
   - Host `smtp.gmail.com`, porta `465`, usuário = seu Gmail, senha = a senha de app, remetente = seu Gmail.
4. Em **Authentication → Rate Limits**, deixe pelo menos 30 emails por hora.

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
