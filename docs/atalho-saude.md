# Atalho "Sincronizar Saúde" (ponte com o Apple Watch)

O atalho lê o app Saúde e manda um resumo das últimas 48 horas para a função `health-ingest` do Supabase. Ele roda sozinho às 23h e ao terminar um treino no Watch. Não precisa de app nativo nem de conta paga.

Você monta uma vez (cerca de 10 minutos), compartilha o link do iCloud e os outros só instalam.

## O que o servidor espera

`POST https://SEU-PROJETO.supabase.co/functions/v1/health-ingest`, com o cabeçalho `X-Ingest-Token: <token do Perfil>` e um JSON com **uma linha por dia** em cada campo:

| Campo | Cada linha | Exemplo |
|---|---|---|
| `exercise_minutes` | `data;minutos` | `2026-11-28;66 min` |
| `steps` | `data;passos` | `2026-11-28;8,123 steps` |
| `active_energy` | `data;kcal` | `2026-11-28;512 kcal` |
| `sleep_hours` | `data de término;duração` | `2026-11-28;7 hr 20 min` |
| `workouts` | `início;tipo;duração` | `2026-11-28T06:10;Traditional Strength Training;45 min` |

O servidor entende unidades em inglês ou português, vírgula ou ponto e "8,123" como oito mil passos. Ele soma por dia, não duplica (pessoa, dia, tipo e origem; treino pelo horário de início) e recalcula a semana e as disputas. O formato antigo, com listas `*_values` e `*_dates`, continua aceito.

## Montar o atalho (iPhone em inglês, iOS atual)

No app **Shortcuts**: **+** → toque no nome no topo → **Rename** → **Sincronizar Saúde** (exatamente assim).

**Bloco de cada métrica diária** (Exercise Minutes, Steps, Active Energy), 5 ações:
1. **Find Health Samples** → *Type* = a métrica; **Add Filter** → *Start Date is in the last 2 days*; *Group by* = **Day**; *Sort by* = **Start Date**.
2. **Repeat with Each** (a entrada deve ser o *Health Samples* da ação de cima).
3. Dentro do Repeat, **Text**: toque no campo, insira a variável **Repeat Item**, toque nela e escolha **Start Date** com *Date Format* **Custom** = `yyyy-MM-dd`; digite `;`; insira **Repeat Item** de novo e escolha **Value**.
4. Depois do *End Repeat*: **Combine Text** com *Repeat Results*, separador **New Lines**.
5. **Set Variable** com o nome do campo: `exercise_minutes`, `steps` ou `active_energy`.

**Sono:** mesmo bloco com *Type* = **Sleep** (Sleep Analysis), sem *Group by*, com o filtro extra *Value is not In Bed* e *is not Awake*. No Text, use **End Date** (`yyyy-MM-dd`) `;` **Duration**. Variável `sleep_hours`.

**Treinos:** no iOS atual, *Find Health Samples* não lista treinos e não há ação para buscá-los (testado em 29/11/2026). Os minutos do treino entram em *Exercise Minutes*; os treinos de força são lançados à mão no app. O campo `workouts` continua aceito pelo servidor, caso a Apple volte a oferecer.

**Enviar:** **Get Contents of URL** → URL do Perfil → Apple Watch; *Method* **POST**; *Headers*: `X-Ingest-Token` = o token; *Request Body* **JSON**, um campo de texto para cada variável acima. Para testar, um **Show Result** no fim mostra `{"ok":true,"saved":N}`.

Para outras pessoas instalarem: no atalho pronto, **Share → Copy iCloud Link**. Em *Setup* (ícone ⓘ do atalho), marque o campo do token como pergunta de importação, para cada um colar o próprio.

## Automações (cada pessoa liga as suas)

1. **Automation → + → Time of Day** → 11:00 PM, Daily → **Run Immediately** → **Sincronizar Saúde**.
2. **Automation → + → Apple Watch Workout** → **Ends**, qualquer treino → **Run Immediately** → **Sincronizar Saúde**.

A tela Exercício mostra a última sincronização, tem o botão **Sincronizar agora** (abre o atalho) e avisa quando passam 2 dias sem dados. O token pode ser revogado no Perfil.

## Se os treinos não vierem (plano B do escopo)

Os detalhes de treino são a parte mais instável dessa ponte. Se não chegarem, a disputa de força passa a usar o **lançamento à mão** (tela Exercício → Lançar treino), que conta igual ao do Watch.
