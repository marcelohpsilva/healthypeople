# Escopo: App de Nutrição em Jogo

28/11/2026 · Marcelo · fonte da verdade do projeto. Se algo não estiver aqui, perguntar antes de inventar.

## Ajustes aprovados depois do documento original

| # | Ajuste | Motivo |
|---|---|---|
| A1 | Login por **código de 6 dígitos** enviado por email, no lugar do link mágico | No iPhone, o app instalado na tela inicial não compartilha a sessão com o Safari. O link do email abriria no Safari e o app continuaria deslogado |
| A2 | Tabelas novas: `avatar_items` (acessórios comprados), `shopping_checks` (itens marcados na lista de compras), `budget_adjustments` (reduções do rebalancear), `contest_entries` (quem entrou em cada disputa) | O escopo prevê essas funções, mas o modelo de dados não tinha onde guardá-las |
| A3 | O workflow diário do GitHub Actions também evita que o GitHub desligue o agendamento por inatividade (60 dias sem commits) | Sem isso, a consulta diária para e o Supabase pausa |
| A4 | O tema "olimpíadas" aparece no app como **Jogos de verão** | "Olimpíadas" é nome oficial protegido, assim como os anéis |

## Resumo e decisões fechadas

O app é um web app instalado na tela inicial do iPhone, de custo zero, que transforma seguir um cardápio em um jogo semanal com avatar cabeçudo, orçamento de calorias em barra de energia e campeonatos entre amigos. A entrega é única, sem dividir em versões.

| # | Decisão | Escolha |
|---|---|---|
| 1 | Objetivo | Configurável por usuário (perder, manter, ganhar massa, comer melhor) |
| 2 | Dieta | O app calcula metas e sugere cardápios. Não prescreve e não substitui nutricionista |
| 3 | Avatar | Rosto recortado no celular sobre 5 corpos desenhados, do estado atual até a meta |
| 4 | Plataforma | App web instalável (PWA). Sem app iOS nativo |
| 5 | Apple Watch | Ponte grátis pelo app Atalhos, que envia os dados do Saúde |
| 6 | Custo | Zero. Só planos gratuitos |
| 7 | Registro do dia | Por refeição, com 3 botões: segui, troquei, escapuli |
| 8 | Comida fora | Foto e uma linha de texto. A IA estima calorias e macros numa faixa, e a pessoa pode ajustar |
| 9 | Desvio | Orçamento semanal de calorias, com as opções rebalancear e compensar. O custo em gramas é só curiosidade |
| 10 | IA | Gemini no plano gratuito, só para comida fora e rebalanceamento |
| 11 | Cardápios | Biblioteca pré-escrita de comida brasileira adaptada ao mercado de BC |
| 12 | Servidor | Supabase grátis (login por email, banco de dados, sincronização) |
| 13 | Jogo | Semana = fase, barra de energia, moedas, sequência e estrelas no domingo |
| 14 | Privacidade | Cada um vê o próprio peso. Os outros veem só % de progresso e pontuação |
| 15 | Campeonato | Ligas por convite, temporadas e disputas configuráveis. Nunca por kg perdido |
| 16 | Casa | Usuários da mesma casa recebem um cardápio conjunto, com porções individuais |
| 17 | Exercício | Padrão da OMS (150 min por semana + 2 treinos de força), ajustável |
| 18 | Tema | Escolhido por usuário: fliperama ou olimpíadas, ambos com estilo próprio |
| 19 | Nomes | Nenhum nome fixo no código. Qualquer pessoa pode entrar |

## Usuários, casas e privacidade

Qualquer pessoa entra com o próprio email, e nenhum nome fica fixo no código. Três círculos:

- **Pessoa:** perfil com sexo biológico (para o cálculo de energia), data de nascimento, altura, peso, nível de atividade, objetivo, ritmo desejado, restrições, alergias e alimentos que não come. Também guarda o tema escolhido.
- **Casa:** 1 a 6 pessoas que comem juntas, vinculadas por convite. A casa recebe um cardápio da semana, e cada pessoa vê a própria porção. Restrições de qualquer membro valem para a casa inteira, e a pessoa com alergia ganha uma troca quando o prato não serve para ela.
- **Liga:** pessoas de casas diferentes que disputam uma temporada.

| Dado | A própria pessoa | Casa | Liga |
|---|---|---|---|
| Peso, medidas, IMC | Sim | Não | Não |
| % de progresso até a meta | Sim | Sim | Opcional (padrão: não) |
| Refeições marcadas e escapulidas | Sim | Sim | Só a pontuação |
| Exercício, passos e sono | Sim | Sim | Só nas disputas em que a pessoa entrou |
| Avatar | Sim | Sim | Sim |
| Foto original | Nunca sai do celular | Não | Não |

O app mostra o IMC como informação, com o aviso de que ele não separa músculo de gordura. O IMC não define o avatar nem as metas. Se o app virar comercial: política de privacidade, consentimento para dados de saúde (LGPD/PIPEDA) e Gemini pago que não use os dados para treino.

## Arquitetura 100% grátis

O app roda no Safari do iPhone, instalado na tela inicial, e guarda tudo no Supabase. A IA e a ponte do Watch passam por funções do servidor, para nenhuma chave ficar no celular.

| Serviço | Plano | Limite que importa |
|---|---|---|
| GitHub Pages | Grátis | Site estático |
| Supabase | Free | 500 MB de banco, 1 GB de arquivos. Pausa após 7 dias sem uso |
| Gemini API | Gratuito | Limite por minuto e por dia. No plano grátis o Google pode usar o conteúdo enviado |
| MediaPipe | Código aberto | Roda no navegador |
| GitHub Actions | Grátis para repositório público | Uma consulta por dia |

## Telas e fluxos

4 abas (Hoje, Semana, Exercício, Liga) + Perfil no canto. A tela Hoje resolve o dia em 4 toques.

**Primeiro acesso (~3 min):** 1. email e código; 2. instalar na tela inicial (passo a passo animado); 3. sexo, nascimento, altura, peso, atividade; 4. objetivo e ritmo; 5. restrições, alergias, não come; 6. foto, recorte do rosto e corpo atual entre 5 estágios (o app sugere, a pessoa decide); 7. tema; 8. casa (criar ou entrar); 9. Watch (opcional).

| Tela | Mostra | Ações |
|---|---|---|
| Hoje | Avatar, barra de energia, 4 refeições com prato e porção, anel de exercício | Segui, troquei, escapuli, ver receita |
| Escapuli (modal) | Câmera e texto, estimativa em faixa com macros | Ajustar porção, rebalancear ou compensar |
| Semana | Mapa da fase, saldo, estrelas previstas, lista de compras da casa | Trocar prato, marcar comprados |
| Exercício | Minutos até 150, força até 2, passos, sono, última sincronização | Lançar treino, sincronizar agora |
| Liga | Ranking, disputas, troféus, histórico de fases | Criar liga, convidar, criar disputa |
| Perfil | Peso no tempo, IMC com aviso, metas, avatar, tema | Pesar-se, editar, trocar tema, casa |

**Fim de fase (domingo à noite):** placar animado com estrelas, moedas, sequência e avatar; depois pesagem e próxima fase.

## Motor nutricional

TMB (Mifflin-St Jeor) = 10·peso + 6,25·altura − 5·idade + s (s = +5 homem, −161 mulher). Gasto = TMB × 1,2 / 1,375 / 1,55 / 1,725. O fator não conta os treinos do Watch.

| Objetivo | Ajuste diário | Proteína | Limites |
|---|---|---|---|
| Perder leve | −275 kcal | 1,6 g/kg do peso-meta | Máx. 1% do peso/semana. Piso 1.200 (mulher) / 1.500 (homem) |
| Perder moderado | −550 kcal | 1,6 g/kg | Mesmos |
| Perder firme | −825 kcal | 1,6 g/kg | Mesmos. Só com IMC > 27 |
| Manter / comer melhor | 0 | 1,2 g/kg | — |
| Ganhar massa | +250 kcal | 1,6 g/kg | Máx. 0,25% do peso/semana |

Fibra: 14 g/1.000 kcal. Divisão: 25% café, 35% almoço, 10% lanche, 30% jantar. Semana = 7 × meta diária.

**Escapulida:** excesso = estimativa (meio da faixa) − refeição planejada.
- **Rebalancear:** divide pelos dias restantes da fase, no máximo −200 kcal/dia e nunca abaixo do piso. O que não couber fica como saldo negativo da fase e não passa para a semana seguinte.
- **Compensar:** minutos = excesso / (MET × 3,5 × peso / 200), com caminhada rápida (4,3), bicicleta (7) e corrida (9,8). Os minutos entram como meta bônus da semana.

Curiosidade em gramas: excesso ÷ 7,7. Pesagem semanal, no mesmo dia e horário; metas recalculadas a cada pesagem.

## Cardápios

~70 itens (40 almoço/jantar, 15 cafés, 15 lanches). Regras: comida de verdade primeiro (Guia Alimentar); prato padrão ½ legumes, ¼ proteína, ¼ arroz/feijão/tubérculo; proteína em toda refeição (25–40 g no almoço e jantar); feijão ou lentilha em 5+ dias; sem açúcar adicionado acima de 10 g por refeição; uma refeição livre por semana (sábado à noite) já no orçamento; cozinhar uma vez, comer duas (jantar rende a marmita do almoço seguinte). A biblioteca gira para não repetir por 3 semanas.

Porções: cada prato guarda a receita da casa e valores por 100 g (Canadian Nutrient File e TACO). O app divide o prato entre os membros conforme a meta de cada um, em gramas e medidas caseiras.

Adaptações BC: feijão carioca → pinto beans; queijo minas → queso fresco/paneer/ricota; requeijão → cream cheese light; mandioca → yuca congelada; tilápia → salmão selvagem ou bacalhau do Pacífico; pão francês → pão integral de fermentação natural.

## Exercício e sono

| Meta | Padrão | Medida |
|---|---|---|
| Aeróbica | 150 min/semana moderada (ou 75 vigorosa) | Minutos de exercício do Watch |
| Força | 2 treinos/semana | Treinos de força/funcional ou à mão |
| Passos | 7.000/dia | iPhone ou Watch |
| Sono | 7 h em 5+ noites | Análise de sono do Watch |
| Bônus | Minutos das escapulidas compensadas | Mesmos minutos |

Meta semanal. Rampa 90/120/150 min em 3 semanas para quem começa. Treino à mão pede tipo, duração e intensidade.

## Jogo, avatar e temas

| Ação | Moedas |
|---|---|
| Segui | 10 |
| Troquei | 7 |
| Escapuli e registrei | 3 |
| Rebalancear ou compensar | +2 |
| Treino | 5 a cada 15 min |
| Pesagem semanal | 5 |

Estrelas (domingo): 1 se o orçamento fechar até 5% acima; 2 se também cumprir a meta de exercício; 3 se também vierem os 2 treinos de força e 5 noites de sono. Sequência: dias seguidos com todas as refeições marcadas. Loja: acessórios sem vantagem no ranking.

Avatar: MediaPipe recorta a cabeça no navegador; filtro de desenho; só o PNG da cabeça vai ao servidor. Corpos SVG em 5 estágios e dois tipos de corpo. Perder/ganhar: estágio sobe a cada 25% do caminho. Manter/comer melhor: sobe com a média de estrelas das últimas 4 fases. Animações elásticas, confete no fim de semana, sons opcionais (desligados). Sem vibração (Safari não permite).

| | Fliperama | Jogos de verão |
|---|---|---|
| Visual | Fonte pixel, neon, tela de TV antiga | Ouro/prata/bronze, pista, tocha |
| Semana | Fase com chefão no domingo | Etapa com pódio no domingo |
| Barra | Vida | Fôlego |
| Estrelas | Estrelas | Medalhas |
| Mascote | Grão, feijãozinho pixelado | Grão com faixa de atleta |

## Campeonatos

Liga por convite de 2 a 30 pessoas, código de 6 letras e link. Temporada mensal por padrão (ou 2, 4, 8 semanas). Disputa = métrica do catálogo + regra; cada pessoa escolhe em quais entra. Métricas relativas à própria meta.

Catálogo: adesão à dieta, estrelas, minutos de exercício (% da meta, limite 150%), treinos de força, passos, sono, calorias ativas, sequência, progresso até a meta (só se todos aceitarem). O catálogo é uma tabela (`metrics`).

## Ponte com o Apple Watch via Atalhos

O Perfil gera um token pessoal e o link do atalho "Sincronizar Saúde". O atalho lê minutos, passos, energia ativa, sono e treinos das últimas 48 h, soma por dia e envia JSON para a função `health-ingest` com o token no cabeçalho. O servidor grava sem duplicar e recalcula. Automações: todo dia às 23h e ao terminar um treino no Watch. Aviso após 2 dias sem dados. Token revogável. Ver [atalho-saude.md](atalho-saude.md).

## Modelo de dados

Ver `supabase/migrations`. Tabelas: profiles, weigh_ins, targets, households, household_members, dishes, meal_plans, meal_logs, health_samples, weeks, leagues, league_members, seasons, contests, contest_scores, ingest_tokens, metrics + (A2) avatar_items, shopping_checks, budget_adjustments, contest_entries. A liga lê apenas `contest_scores`. A foto do prato não é guardada.

## Premissas, riscos e fora do escopo

Premissas testadas na primeira semana: Atalhos envia os dados do Saúde; recorte do rosto funciona numa selfie comum (10 fotos); Gemini grátis dá conta (20 pratos). Plano B: treino à mão; ajuste manual do recorte; busca na biblioteca sem IA. Ver [premissas.md](premissas.md).

Riscos: Gemini muda o plano grátis (modo manual); Supabase pausa (Actions diário); iOS apaga dados locais (tudo vai para o servidor); estimativa erra 20–30% (faixa ajustável); avatar ofende (estágio escolhido e avatar desligável); metas inadequadas para gestantes, menores ou transtorno alimentar (bloqueia déficit e recomenda profissional).

Fora do escopo: app iOS nativo, IA de imagem para o avatar, dieta prescrita, pontuação por kg, contar calorias do que seguiu o cardápio, qualquer serviço pago, notificações push, Android e Google Fit.
