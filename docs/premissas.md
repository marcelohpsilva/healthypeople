# Premissas a testar (primeira semana)

Três premissas podem derrubar partes do plano. Os testes ficam no app, em **Perfil → Laboratório** (ou `#/lab`). O que dava para testar sem o iPhone e sem as contas já foi testado aqui.

| # | Premissa | Teste | Plano B | Situação |
|---|---|---|---|---|
| 1 | O Atalhos envia os dados do Saúde | Montar o atalho num iPhone real e conferir minutos, passos, sono, energia ativa e treinos | Treino à mão para a disputa de força | **Testada em parte (29/11/2026, iOS atual, em inglês).** Leitura ok para minutos de exercício, passos e sono (7,1 h, 7,6 h e 5,7 h por noite). **Treinos: não existe mais o tipo Workouts em Find Health Samples nem ação para buscar treinos → plano B ativo.** Falta testar o envio (depende do Supabase) |
| 2 | O recorte do rosto fica bom numa selfie comum | 10 fotos com luz e fundo variados no Laboratório | A pessoa ajusta o recorte com os botões (já implementado) | **Falta o iPhone e as selfies.** O MediaPipe é servido pelo próprio app, sem CDN |
| 3 | O Gemini grátis dá conta | 20 pratos reais, comparando a estimativa com o rótulo ou a tabela | Busca na biblioteca ou digitar as kcal, sem IA (já implementado) | **Falta a chave do Gemini.** Função pronta; o modelo é configurável pela variável `GEMINI_MODEL` |

## Resultado da premissa 1 (29/11/2026)

- **Funciona:** *Find Health Samples* com *Group by Day* para Exercise Minutes e Steps; Sleep sem agrupar, um trecho por linha.
- **Formato real do iPhone:** valores sem unidade ("66", "9809"); duração do sono em cronômetro ("3:00" = 3 min, "1:04:32"). O servidor foi ajustado e testado com esses dados reais.
- **Não funciona:** treinos. O atalho não tem como listar treinos no iOS atual. **Plano B:** os minutos de treino continuam vindo do Watch (entram em Exercise Minutes); o número de treinos de força é lançado à mão na aba Exercício.
- **Falta:** energia ativa (mesmo padrão dos passos) e o envio para o servidor, que depende do Supabase.

## Como registrar o resultado

Anote aqui depois de testar:

- **Atalhos:** quais tipos chegaram (✅/❌), quanto tempo levou, se as automações rodaram sem perguntar.
- **Rosto:** em quantas das 10 o rosto foi achado e quantas ficaram boas sem ajuste.
- **Gemini:** quantos dos 20 ficaram com o valor real dentro da faixa, erro médio, falhas por limite.
