# Premissas a testar (primeira semana)

Três premissas podem derrubar partes do plano. Os testes ficam no app, em **Perfil → Laboratório** (ou `#/lab`). O que dava para testar sem o iPhone e sem as contas já foi testado aqui.

| # | Premissa | Teste | Plano B | Situação |
|---|---|---|---|---|
| 1 | O Atalhos envia os dados do Saúde | Montar o atalho num iPhone real e conferir minutos, passos, sono, energia ativa e treinos no Laboratório | Treino à mão para a disputa de força | **Falta o iPhone.** O servidor já aceita o formato do Atalhos (listas em texto, números com vírgula, sono em minutos, treino em segundos), com testes automáticos |
| 2 | O recorte do rosto fica bom numa selfie comum | 10 fotos com luz e fundo variados no Laboratório | A pessoa ajusta o recorte com os botões (já implementado) | **Falta o iPhone e as selfies.** O MediaPipe é servido pelo próprio app, sem CDN |
| 3 | O Gemini grátis dá conta | 20 pratos reais, comparando a estimativa com o rótulo ou a tabela | Busca na biblioteca ou digitar as kcal, sem IA (já implementado) | **Falta a chave do Gemini.** Função pronta; o modelo é configurável pela variável `GEMINI_MODEL` |

## Como registrar o resultado

Anote aqui depois de testar:

- **Atalhos:** quais tipos chegaram (✅/❌), quanto tempo levou, se as automações rodaram sem perguntar.
- **Rosto:** em quantas das 10 o rosto foi achado e quantas ficaram boas sem ajuste.
- **Gemini:** quantos dos 20 ficaram com o valor real dentro da faixa, erro médio, falhas por limite.
