# 0167. Medir o tempo do servidor, somar faixas em vez de percentis e alertar pela fração de quem usa

- Status: aceito
- Data: 2026-12-31
- Complementa: [0067](0067-metricas-da-api-e-da-vps.md), [0071](0071-alertas-em-canais-do-servidor-dos-devs.md),
  [0143](0143-observabilidade-de-queries-e-render.md) e [0149](0149-desempenho-completo-no-mesmo-postgres.md)

## Contexto

A Salinha passou de ~700 para 2.381 contas em poucos dias. As medições e os alertas foram
feitos para ~15 pessoas em call, e a produção de 28 a 31/12/2026 mostrou onde erravam:

- **A latência contava a internet da pessoa.** O corpo de um envio e uma resposta grande passam
  pelo Caddy no ritmo do cliente: `POST /api/presence` tinha média de 557 ms com 32 ms de banco, e
  os exemplos "mais lentos" eram fotos e telemetria de 40 a 123 s.
- **Mais da metade dos pedidos não aparecia em rota nenhuma.** Com o teto de 20 rotas por janela,
  `api_route_metrics` somava 628 mil dos 1,42 milhão de pedidos de 29/12 (44%).
- **Percentil de percentil.** O painel mostrava a média dos p50 (8,0 ms em 30/12; o certo é ~4,3)
  e, por rota, o maior p95 das janelas.
- **Cada deploy perdia o fim da medição**, justo quando os pedidos são cortados.
- **Alerta que não disparou:** o pool do banco acumulou 157 mil segundos de espera em três dias,
  com p95 de 16 s, e sete quedas de 200 a 416 erros 5xx, sem um aviso.
- **Alerta à toa:** 20 "decodificador falhando em massa" com 4 pessoas de 8 a 29 assistindo e 12
  "pico de erro" (3 com `@all`) do mesmo erro antigo.
- **A própria medição pesava:** 690 dos 792 MB do banco, 287 MB só de exemplos de desenho.

## Opções consideradas

1. **Corrigir no que existe** *(escolhida)*: tirar a espera do cliente na origem, guardar as faixas
   do histograma na linha e somar na leitura, como a aba Desempenho já faz.
2. **Uma coleta só** (`httpmetrics` e `apptrace` medem quase o mesmo). É o destino certo, mas muda
   duas telas e os alertas de uma vez; fica para depois.
3. **Prometheus e Grafana.** Já descartado nos ADRs 0067 e 0149, e a VPS está com menos folga.

## Decisão

- **`platform/clientwait`**: embrulha o corpo e a resposta e soma o tempo parado em `Read` e
  `Write`. Os dois medidores descontam esse tempo.
- **`(demais rotas)`**: o que passa do teto vai somado numa linha. Os alertas e "O que arrumar
  primeiro" a ignoram.
- **`buckets`** em `api_metrics` e `api_route_metrics` (migration 000327). `p95_ms` da série segue
  sendo o pior minuto (é o que o painel escreve); o do período é `p95_period_ms`.
- **Desligamento**: depois do último pedido, o coletor grava o pedaço que falta, com até 2 s. As
  linhas do mesmo minuto se somam.
- **Regra que conta pessoas** usa um mínimo **e** uma fração de quem está usando. Regra de fila ou
  de erro olha a soma de 5 minutos, porque a crise vai e volta.
- **Regras novas**: `api_burst`, `oom_kill`, `db_connections` e `cert_expiring`.
- **Exemplos de desenho**: só os de 16 ms ou mais (4% do volume). As somas continuam completas. Os rápidos já guardados
  não são apagados: saem pela limpeza de 14 dias.
- **`/healthz` e o vigia do banco** têm conexão própria: pool cheio não é banco fora do ar.

## Consequências

- O p95 cai de um dia para o outro nas rotas de envio sem nada ter ficado mais rápido: a
  comparação com o período anterior só vale 14 dias depois.
- O envio lento de alguém deixa de aparecer no servidor. Quem mede isso é o app (`device_samples`).
- Servidor travado ao escrever numa conexão boa também conta como espera do cliente; não há como
  separar daqui.
- `error_spike` com muita gente conectada demora mais para avisar de um erro que pega poucos. O
  erro novo continua saindo em `error_new`.

## Fontes

- Por que não se tira média de percentil: https://prometheus.io/docs/practices/histograms/
- Buffer de UDP do LiveKit: https://docs.livekit.io/home/self-hosting/deployment/
