# 0168. Resumo por sessão no painel das lives, e sinais que mediam outra coisa

- Status: aceito
- Data: 2026-12-31
- Complementa: [0029](0029-observabilidade-das-lives.md) (o painel e as tabelas),
  [0032](0032-sinais-de-qualidade-das-lives-e-calls.md), [0069](0069-metricas-do-aparelho.md),
  [0070](0070-telemetria-de-calls-e-lives-no-android.md) e [0074](0074-sinais-novos-de-midia.md)

## Contexto

Em 28/12/2026 o uso foi de ~100 para ~410 pessoas por dia, e o painel não acompanhou (dados de
17/12 a 31/12, só `SELECT`):

- O relatório lia no máximo **3 000 sessões**. Com ~3 000 por dia, "7 dias" e "14 dias" mostravam
  só as últimas **23 h**, sem avisar.
- Cada abertura reagregava todas as amostras do período: 8,3 s para 13 mil sessões e 510 mil
  amostras (3,5 s em média na rota, 12,9 s no pior caso).
- "Latência alta" era ≥ 150 ms. Desde a mudança da VPS para Dallas (21/12) o normal do Brasil é
  157 ms: o motivo marcava ~70% das leituras de voz.
- "Abaixo do alvo" contava tela parada e jogo lento: 63% das leituras do computador; sem elas, 31%.

E alguns sinais não mediam o que diziam:

- **Travadas** (`long_ms`): era a duração do quadro (Long Animation Frames), que inclui a espera
  para desenhar. Em 843 linhas com 30 s ou mais de "travada" por minuto, o atraso do laço de
  eventos era de 6 ms e a CPU do app, 1,7%. 251 de 607 pessoas apareciam com "Travadas longas".
- **Microfone engasgando** (`dsp_underrun_pct`): em 85% das leituras com engasgo a saída de áudio
  engasgava junto. É a saída do PC, contada duas vezes e com o motivo errado.
- **Android**: ficou com as contas de antes da emenda de 25/11 da 0032. 5 677 leituras de voz com
  0 s, 190 no teto de 600 s, metade dos eventos com a mesma hora, `target_fps` de 15 em 100% das
  transmissões (o padrão do SDK, não o escolhido) e `app_version` 0.1.0 para 651 pessoas.
- **Entrada abandonada**: 231 de 235 saídas foram antes de 3 s, gente trocando de canal.

## Opções consideradas

**O painel lento e cortado:**

1. **Só subir o teto.** A conta já lia tudo antes de cortar, então mostraria o período inteiro no
   mesmo tempo. Mas o tempo cresce com o uso: em duas semanas no ritmo atual, ~3× mais amostras.
2. **Visão materializada.** `REFRESH` refaz tudo a cada vez: a mesma conta de 8 s, em horário fixo.
3. **Memória do backend.** Perde a cada deploy (várias vezes por dia) e refaz tudo na abertura.
4. **Uma linha de resumo por sessão, refeita só enquanto ela manda dado** (escolhida). É o padrão de
   tabela de resumo incremental (o `rollup` de séries temporais), sem dependência nova.

**Separar versões e apps:** uma aba por app repetiria telas; um filtro em cima das abas que já existem
responde "a última versão piorou?" sem tela nova (escolhido).

## Decisão

- Tabela `live_session_stats` (migration 000329), uma linha por sessão, apagada com ela. O backend a
  atualiza no boot, a cada 5 min e ao abrir o painel, refazendo as sessões vistas desde 20 min antes
  do último resumo (o app reenvia eventos de até 15 min atrás). Medido na produção: 11 s na primeira
  vez, 0,17 s nas seguintes.
- O relatório conta o período inteiro (teto de 60 mil sessões, e avisa se cortar) e diz quantas
  sessões e pessoas entraram.
- Filtro por app e versão (`target`, `version`) nas abas Lives, Chamadas, Distribuição e Eventos, e a
  tabela "Voz por app e versão" na aba Chamadas.
- "Abaixo do alvo" usa a regra da aba Motor (`engineGapSQL`), pelo tempo: tela parada, live sem
  ninguém assistindo e, no motor nativo, jogo lento ficam fora.
- "Latência alta" passa a ser ≥ 300 ms (~2% das leituras).
- `long_ms`, `long_count` e `long_max_ms` contam só o tempo **preso** (`blockingDuration`; na
  `longtask`, o que passa de 50 ms).
- O microfone só leva a culpa quando a saída de áudio está boa; na pontuação vale o pior dos dois.
- No painel do aparelho: memória livre é o décimo pior, abertura é a mediana e cliques lentos pedem um
  a cada 5 min visíveis. Antes, um momento ruim isolado marcava a pessoa.
- O Android passa às contas do desktop (voz a voz, média do intervalo, hora da leitura, fila de
  reenvio, `ago_ms`), manda a qualidade escolhida e a saída de áudio escolhida, e a versão do APK
  vira `0.1.<versionCode>`.

**Fora:** coletar qualquer dado novo. Tudo aqui conserta ou resume o que já se mandava.

## Consequências

- Compare períodos só por `app_version`: `long_ms` (desktop e web), `entrada_abandonada` e, no
  Android, `loss_pct`, `recv_loss_pct`, `concealed_pct`, `seconds` e `target_fps` mudam de significado.
- O painel antigo (app sem atualizar) continua funcionando: o JSON só ganhou campos.
- Uma linha a mais por sessão (~400 bytes): ~17 MB em 14 dias com 3 mil sessões por dia.
- Mudar uma conta do resumo não refaz as sessões que já pararam: apague as linhas
  (`DELETE FROM live_session_stats`) numa migration e o backend refaz tudo no boot.
- O resumo diário e os alertas têm a própria regra de "abaixo do alvo" e não mudam aqui.

## Fontes

- W3C, Long Animation Frames (`blockingDuration` × `duration`):
  https://w3c.github.io/long-animation-frames/
- Chrome, Long Animation Frames API: https://developer.chrome.com/docs/web-platform/long-animation-frames
- MDN, `AudioPlaybackStats`: https://developer.mozilla.org/en-US/docs/Web/API/AudioPlaybackStats
