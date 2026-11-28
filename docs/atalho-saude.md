# Atalho "Sincronizar Saúde" (ponte com o Apple Watch)

O atalho lê o app Saúde e manda um resumo das últimas 48 horas para a função `health-ingest` do Supabase. Ele roda sozinho às 23h e ao terminar um treino no Watch. Não precisa de app nativo nem de conta paga.

Você monta uma vez (cerca de 10 minutos), compartilha o link do iCloud e os outros só instalam.

## O que o servidor espera

`POST https://SEU-PROJETO.supabase.co/functions/v1/health-ingest`, com o cabeçalho `X-Ingest-Token: <token do Perfil>` e um JSON neste formato. As listas podem ir como texto, um item por linha, que é como o Atalhos junta listas:

| Campo | Conteúdo |
|---|---|
| `exercise_minutes_values` / `exercise_minutes_dates` | Minutos de exercício por dia e a data de cada um |
| `steps_values` / `steps_dates` | Passos por dia |
| `active_energy_values` / `active_energy_dates` | Energia ativa (kcal) por dia |
| `sleep_hours_values` / `sleep_hours_dates` | Duração de cada trecho de sono (horas) e a data de término |
| `workout_types` / `workout_minutes` / `workout_starts` | Tipo, duração e início de cada treino |

As datas vão em ISO 8601 (`2026-11-27T23:00:00-08:00`) ou `2026-11-27`. O servidor soma por dia, não duplica (pessoa, dia, tipo e origem; treino pelo horário de início) e recalcula a semana e as disputas.

## Montar o atalho

No app **Atalhos**, toque em **+** e dê o nome **Sincronizar Saúde**.

**1. Token**
- Adicione **Texto** e cole o token do Perfil. Renomeie a variável para `Token`.
- Ao compartilhar, em **Configurar → Perguntas de importação**, marque esse campo de texto, para cada pessoa colar o próprio token ao instalar.

**2. Para cada métrica diária** (Minutos de exercício, Passos, Energia ativa), repita:
- **Encontrar Amostras de Saúde** em que *Tipo* é a métrica e *Data de início* está *nos últimos 2 dias*. Em *Agrupar por*, escolha **Dia**.
- **Obter Detalhes de Amostras de Saúde → Valor**. Defina a variável `<metrica>_valores`.
- De novo a partir das amostras: **Obter Detalhes → Data de início**, depois **Formatar Data → ISO 8601**. Defina a variável `<metrica>_datas`.

**3. Sono**
- **Encontrar Amostras de Saúde** em que *Tipo* é **Análise do Sono**, *Data de início* está nos últimos 2 dias e *Valor* **não é** "Na Cama" nem "Acordado".
- **Obter Detalhes → Duração**. Se vier em minutos, o servidor converte. Variável `sono_valores`.
- **Obter Detalhes → Data de término** → **Formatar Data → ISO 8601**. Variável `sono_datas`.

**4. Treinos**
- **Encontrar Amostras de Saúde** em que *Tipo* é **Treinos** e *Data de início* está nos últimos 2 dias.
- **Obter Detalhes → Tipo de treino** → `treino_tipos`; **Duração** → `treino_minutos`; **Data de início** → **Formatar Data ISO 8601** → `treino_inicios`.

**5. Enviar**
- **Obter Conteúdo do URL**: URL do Perfil → Apple Watch; Método **POST**; Cabeçalho `X-Ingest-Token` = variável `Token`; Corpo da solicitação **JSON** com os campos da tabela acima, cada um apontando para a variável correspondente (tipo Texto).
- Opcional para teste: **Mostrar Resultado**. A resposta é `{"ok":true,"saved":N}`.

## Automações (cada pessoa liga as suas)

1. **Automação → + → Horário do Dia** → 23:00, Diariamente → **Executar Imediatamente** → ação **Executar Atalho: Sincronizar Saúde**.
2. **Automação → + → Apple Watch** (ou "Treino") → **Ao terminar** qualquer treino → **Executar Imediatamente** → **Sincronizar Saúde**.

A tela Exercício mostra a última sincronização, tem o botão **Sincronizar agora** (abre o atalho) e avisa quando passam 2 dias sem dados. O token pode ser revogado no Perfil.

## Se os treinos não vierem (plano B do escopo)

Os detalhes de treino são a parte mais instável dessa ponte. Se não chegarem, a disputa de força passa a usar o **lançamento à mão** (tela Exercício → Lançar treino), que conta igual ao do Watch.
