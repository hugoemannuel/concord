# 0149. Completar a aba Desempenho no mesmo Postgres, com baldes somados e o eixo inteiro do período

- Status: aceito
- Data: 2026-12-27
- Complementa: [0143](0143-observabilidade-de-queries-e-render.md) (coleta e primeira versão da aba), [0067](0067-metricas-da-api-e-da-vps.md) (máquina e retenção de 14 dias)

## Contexto

A primeira versão da aba tinha os dados, mas não respondia às perguntas de quem
abre a tela ("está tudo bem?", "o que eu arrumo primeiro?") e tinha erros de medição:

- a "janela" no fim da página mostrava só os trechos com dado, sem hora nem
  legenda: servidor parado e servidor sem pedidos pareciam a mesma coisa;
- o resumo do servidor usava a média do p50 de cada rota e o maior p95 delas, o que
  não é um percentil; e a taxa por minuto dividia pelo período inteiro, mesmo com
  buracos na medição;
- só entravam as 30 rotas mais pesadas de cada minuto, então o total do servidor
  saía menor que o real;
- falha do servidor (5xx) e pedido recusado (4xx) eram a mesma coisa;
- `BEGIN`/`COMMIT` contavam como consulta, e uma conexão de WebSocket contava como
  um pedido de horas;
- normalizar o SQL a cada consulta era a parte mais cara da medição.

Forças: VPS de 2 vCPU e 4 GB, nenhum serviço nem dependência nova, nenhum dado de
pessoa, e o app antigo continua mandando as medições das telas no mesmo formato.

## Opções consideradas

1. **Guardar um total por minuto e somar baldes na leitura, no mesmo Postgres** *(escolhida)*.
   Uma linha por minuto (`apm_minutes`) dá o total certo e diz se houve medição.
   Contra: percentil com o erro do tamanho do balde.
2. **Guardar cada pedido** e calcular percentil exato. Milhões de linhas em 14 dias,
   caro demais para esta máquina.
3. **Prometheus + Grafana, ou um serviço de fora**. Já descartado nos ADRs 0067 e
   0143: mais um processo na VPS ou custo por mês, e fora do painel do time.
4. **Tabelas resumidas por hora e por dia**, para períodos longos. Mais escrita e
   duas fontes para o mesmo número; fica para quando a leitura de 14 dias pesar.

## Decisão

- **Medição** (`platform/apptrace`): o texto normalizado de cada SQL fica em memória
  (até 4.096), então cada consulta custa uma busca num mapa. Controle de transação e
  `/ws` ficam de fora. Falha do servidor é guardada à parte, com a contagem por status.
- **Tabelas novas** (migration 000314, que só cria): `apm_minutes` (total por minuto;
  minuto sem linha = sem medição, linha zerada = ninguém usou), `apm_queries` +
  `apm_query_windows` (consulta por rota a cada 5 min, só as que mais gastaram) e
  `apm_render_versions` (telas por aparelho e versão, por hora). Tudo sai em 14 dias.
- **Leitura**: percentil sempre dos baldes somados; taxa pelos minutos medidos;
  comparação com o período anterior só com metade dos minutos medidos e amostra
  mínima. O total de antes de `apm_minutes` sai de `apm_endpoint_windows`, e o `/ws`
  antigo é ignorado: nada é copiado nem apagado.
- **"O que arrumar primeiro"** são regras fixas em `apmobs/limits.go` (falha, piora,
  repetição, rota ou consulta pesada, tela que engasga), com amostra mínima. O texto
  fica no app.
- **Tela**: período e linha do tempo no topo valem para as quatro visões (geral, rotas,
  consultas, telas). A linha do tempo tem o eixo inteiro, marca o que não foi medido e
  deixa escolher um trecho arrastando, tocando ou com as setas. Período, trecho,
  filtros, ordem e item aberto ficam na URL.
- Processador, memória e disco continuam só na Observabilidade; a aba aponta para lá.

## Consequências

- Os números mudam em relação à versão anterior, que errava para menos nos totais e
  para mais na repetição de consultas.
- Até a retenção passar (14 dias), o período antigo mostra falhas como recusas e
  repetição exagerada; a tela avisa quando o período pega essa parte.
- Percentil é aproximado (interpolado dentro do balde); com pouca amostra a tela diz
  isso em vez de mostrar o número.
- `apm_endpoint_windows` continua com 30 rotas por minuto: a soma das rotas pode ser
  menor que o total do servidor.
- Períodos de 7 e 14 dias leem centenas de milhares de linhas; por isso a tela se
  atualiza a cada 5 minutos neles (1 minuto nos curtos). Se pesar, o próximo passo é a
  opção 4.

## Fontes

- Por que não se tira média de percentil, e o erro dos baldes: https://prometheus.io/docs/practices/histograms/
- Duas pontas que andam pelo teclado: https://www.w3.org/WAI/ARIA/apg/patterns/slider-multithumb/
- Todo arraste precisa de um caminho sem arrastar: https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
- 16 ms por quadro: https://web.dev/articles/rendering-performance
- `QueryTracer` do pgx: https://pkg.go.dev/github.com/jackc/pgx/v5#QueryTracer
