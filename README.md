# Healthy People

App web de nutrição em formato de jogo: o cardápio da semana vira uma fase, o orçamento de calorias vira barra de energia e os amigos disputam campeonatos. Instalável no iPhone (PWA), com custo zero.

- Escopo (fonte da verdade): [docs/escopo.md](docs/escopo.md)
- O que precisa de clique humano (contas e chaves): [docs/roteiro-paineis.md](docs/roteiro-paineis.md)
- Atalho do Apple Watch: [docs/atalho-saude.md](docs/atalho-saude.md)
- Premissas a testar: [docs/premissas.md](docs/premissas.md)

## Estrutura

| Pasta | O que tem |
|---|---|
| `packages/core` | Toda a lógica, sem React: metas (Mifflin-St Jeor), orçamento semanal, rebalancear e compensar, moedas, estrelas, avatar, cardápio da casa, porções, lista de compras, campeonatos e a biblioteca de 71 pratos. Reaproveitável num app nativo futuro |
| `apps/web` | O app (Vite + React + TypeScript + Tailwind + Framer Motion), PWA |
| `supabase/migrations` | Tabelas, RLS, funções (casa, liga, loja, pontuação, token) e bucket do avatar |
| `supabase/functions` | `health-ingest` (Atalhos), `estimate-dish` e `rebalance-tip` (Gemini) |
| `supabase/tests` | Teste de privacidade da RLS num Postgres comum |
| `.github/workflows` | Deploy no Pages, deploy do Supabase e consulta diária |

## Rodar localmente

```bash
npm install
```

```bash
npm test
```

```bash
npm run dev
```

Sem `apps/web/.env.local`, o app roda em **modo prévia**: os dados ficam no navegador e qualquer código de login serve. Para usar o Supabase, copie `apps/web/.env.example` para `apps/web/.env.local` e preencha.

Teste da RLS (precisa de um Postgres local):

```bash
bash supabase/tests/run.sh
```

Para atualizar o `seed.sql` depois de mudar pratos ou métricas:

```bash
npm run seed:sql
```
