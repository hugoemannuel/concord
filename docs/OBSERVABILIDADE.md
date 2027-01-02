# Observabilidade das lives

O que existe para saber como as lives e calls estão de fato, e onde agir.
Decisão e alternativas: [ADR 0029](adr/0029-observabilidade-das-lives.md); os
sinais de qualidade (cada um com a pergunta e a ação que ele habilita):
[ADR 0032](adr/0032-sinais-de-qualidade-das-lives-e-calls.md); o app Android:
[ADR 0070](adr/0070-telemetria-de-calls-e-lives-no-android.md).
Como ligar na VPS: [HOSPEDAGEM.md](HOSPEDAGEM.md#métricas-do-livekit-observabilidade-das-lives).
Os erros do app (desktop, web, Android e panics do backend) estão em [Erros do app](#erros-do-app).

## O que é coletado

| Fonte | Tabela | De quanto em quanto | O quê |
|---|---|---|---|
| LiveKit (`/metrics`, Prometheus em 127.0.0.1) + `/proc` da VPS | `livekit_metrics` | 1 min | banda entrando/saindo, retransmissões, perda na subida (quem publica → SFU) e na descida (SFU → quem assiste), NACK, PLI, RTT, jitter, nota de qualidade, salas, participantes, tracks, CPU e memória do LiveKit e da VPS |
| App (quem transmite) | `live_sessions` (`transmite`) + `live_samples` | 20 s | codec, placa ou processador, resolução e fps codificados × escolhidos, **fps da captura** (`capture_fps`), **ms por quadro no codificador** (`codec_ms`), Mbps, `qualityLimitationReason`, degrau do controlador e trocas, camadas, reserva, quadros-chave, PLI, NACK, UDP/TCP/TURN; **perda e jitter na subida** (`loss_pct`, `jitter_ms`, do `remote-inbound-rtp`), **QP médio** (`qp`), **fonte** (`source_width`/`source_height` e `surface`: `monitor`, `window`, `browser`) e, na 1ª amostra, **tempo até a live no ar** (`start_ms`) |
| App (quem assiste) | `live_sessions` (`assiste`) + `live_samples` | 20 s | codec, decodificador na placa ou no processador, resolução, **quadros/s que chegaram** (`recv_fps`) × decodificados (`fps`), **ms por quadro no decodificador** (`codec_ms`), perda, jitter, congelamentos, quadros descartados, pausa do servidor, UDP/TCP/TURN; na 1ª amostra, **tempo até o primeiro quadro** (`start_ms`) |
| App (voz) | `live_sessions` (`call`) + `live_samples` | 60 s | RTT, perda (média do intervalo) e jitter vistos pelo servidor, UDP/TCP/TURN; **o que eu ouço**: % de áudio sintetizado (`concealed_pct`, voz a voz) e perda no áudio recebido (`recv_loss_pct`, a **menor** entre as vozes); **tempo para conectar** (`connect_ms`); **processamento do microfone** (`dsp_underrun_pct`: % do tempo atrasado; `dsp`: o que estava ligado), **saída de áudio** (`playout_synth_pct`: % sintetizado pela saída do PC) e **câmera** (`cam_fps`, `cam_height`, `cam_limitation` da minha câmera; `cam_freezes` das que recebo) |
| App e servidor | `live_events` | quando acontece | início, fim, qualidade caiu/voltou, reserva ligada, codificador/decodificador no processador, codec trocou, **codec escolhido (e por quê)**, congelamento longo (≥ 2 s em 20 s), pausada pelo servidor, **voz não conectou (etapa e motivo)**, **voz reconectou (tempo fora)**, **entrada lenta (tempo por etapa)**, **entrada abandonada (nova tentativa ou saiu)**, **retomou** (o app recomeçou no meio da call: buraco e versão; do servidor), **live não começou** (`live_falhou`: `seletor`, `codec`, `publicação` ou `nativo`, e o nome do erro; na sessão da voz), **PC dormiu** (`pc_dormiu`: quanto tempo, na hora em que acordou; na sessão da voz); do Android: **saiu do app** (`segundo_plano`), **voltou ao app** (`primeiro_plano`, tempo fora), **trocou de rede** (`rede_trocou`, `wifi → cellular-4g`), **saída do áudio** (`rota_do_audio`: `bluetooth`, `headset`, `speaker`, `earpiece`) |

Contexto de cada sessão: SO, versão do app, plataforma (`target`: `desktop`,
`web` ou `android`; o backend descarta outro valor), placa de vídeo (renderer
do WebGL), núcleos do processador, a coluna `network` e, no Android, o aparelho
(`device`, fabricante e modelo). **No desktop e na web, `network` não é o tipo de
rede** (wi-fi/cabo/4G): é o `navigator.connection.effectiveType` do Chromium, uma
estimativa de velocidade, que dá "4g" em ~90% das sessões do desktop (1 362 de
1 467, de 11/11 a 25/11). Não use para separar wi-fi de cabo; por isso a
distribuição por rede só conta o Android, onde o valor é o tipo de rede de fato.
Nada do que se fala, escreve ou mostra. Tudo fica 14 dias (o backend apaga de
hora em hora). Visitante sem conta não manda.

Nos contadores das amostras (`freezes`, `freeze_ms`, `frames_dropped`,
`key_frames`, `pli`, `nack`, `step_changes`) o valor é a diferença no intervalo
`seconds`. `fps`, `capture_fps`, `recv_fps`, `codec_ms`, `concealed_pct` e
`recv_loss_pct` são médias do intervalo (a partir do app com a ADR 0032; antes,
`fps` era o do momento da leitura); o resto é o valor no momento. A primeira amostra de cada sessão é a
base (contadores zerados, `seconds = 0`).

**Mudou de significado** com a [emenda de 25/11/2026 da ADR 0032](adr/0032-sinais-de-qualidade-das-lives-e-calls.md#emenda-2026-11-25-a-telemetria-não-perde-nem-distorce-o-que-mede)
(compare períodos filtrando por `app_version`; vale para o desktop e o app web desde
então e para o app Android a partir da versão `0.1.<número>`; no Android `0.1.0`, o
significado é o antigo):

- `recv_loss_pct`: era a perda somando todas as vozes (acusava a rede de quem ouve
  quando a perda era da subida de quem fala); agora é a **menor** perda entre as vozes
  com ≥ 100 pacotes no intervalo (nula sem voz com tráfego).
- `concealed_pct`: soma das diferenças voz a voz; voz que entra ou sai no intervalo
  não zera nem infla mais a leitura.
- `loss_pct` da voz: era o `fractionLost` do último RTCP (instante); agora é a média
  do intervalo (nula com o microfone mudo, sem pacotes).
- `seconds` da voz: era a hora do último RTCP (chegava a 600 s perto de quedas);
  agora é a hora da leitura.
- `degrau_caiu`: o motivo entre parênteses é o do controlador (`bandwidth`, `cpu`), não
  o `qualityLimitationReason` (que dava `none` em 85 % das quedas).
- `app_version` no app web: era vazia; agora é a versão do build.
- Hora dos eventos e do fim: era a da chegada ao servidor; agora é a do fato (o app
  manda `ago_ms`, com teto de 15 min) e o que falhou no envio vai de novo no ciclo
  seguinte (fila de 20, sem as amostras).
- Fim das sessões: além do que o app manda, a sessão de voz retomada (mesma pessoa e
  call, parada há 30 s–5 min) e a sessão sem notícia há mais de 10 min são fechadas
  pelo servidor no último sinal delas (`ended_at = last_seen_at`).

**Mudou de significado** com a [ADR 0168](adr/0168-resumo-por-sessao-no-painel-das-lives.md)
(31/12/2026; filtre por `app_version`):

- `long_ms`, `long_count`, `long_max_ms` (`device_samples`): eram a duração do quadro, com a espera
  para desenhar (chegava a 10 s com a janela atrás de um jogo); agora é só o tempo em que a
  interface ficou presa.
- `entrada_abandonada` com `saiu`: só depois de 3 s de espera (antes disso é troca de canal).
- Android: `target_fps` e `target_height` são a qualidade escolhida (antes, sempre 15 fps, o padrão
  do SDK) e `rota_do_audio` respeita a saída que a pessoa escolheu.

### Sinais novos de mídia (ADR 0074)

[ADR 0074](adr/0074-sinais-novos-de-midia.md): o que as análises de 11/11 a 25/11
não conseguiram responder. Tudo nulo em versões anteriores do app.

- **Tela parada não é congelamento.** O Chromium para de capturar quando a tela não
  muda; quem assiste recebe só quadros de repetição e o `freezeCount` conta intervalos
  que ninguém vê. O painel separa os congelamentos das amostras de `assiste` com
  menos de **1 000 bytes por quadro recebido** (`bitrate_kbps × 125 / recv_fps`) em
  `static_freezes` e os desconta dos "congelamentos por minuto" (piores sessões,
  lives recentes e distribuição). Vale também para os dados antigos. A regra é
  provisória: calibre com a consulta "bytes por quadro" abaixo. A amostra de 20 s
  que mistura tela parada e movimento não é descontada.
- `start_ms`: quem transmite = até a publicação, a partir do stream do seletor
  (Chromium), da fonte já escolhida (nativa no Windows, que conta a abertura do
  helper) ou do `capturing` do helper (nativa no Linux), então os dois sistemas não
  se comparam; quem assiste = do "assistir" ao primeiro quadro
  no `<video>` (`loadeddata`; se a live só aparece na tela depois, conta essa espera).
  Acima de 60 s é descartado.
- `codec_escolhido` da live nativa: `nativo: h264 placa` (ou `proc.`); no Windows também
  `av1`, `h265` e `vp9`, com o som junto (`nativo: h265 placa | som: janela`). Sem `nativo:` é
  o Chromium. No Chromium, `av1 proc. (L1T1 placa)` = o AV1 sem camadas temporais
  sairia na placa (é o L1T3 que barra).
- `encoder_software`/`decoder_software`: o detalhe leva o componente (`H265 ·
  libavcodec`).
- `dsp_underrun_pct` vem do `AudioContext.playbackStats` do microfone (Chromium do
  Electron 44); onde não existe, fica nulo e o `dsp` vai sozinho. `playout_synth_pct`
  vem do `media-playout` do `getStats()`; nulo se o relatório não trouxer.
- **Não repetidos aqui** (cruze com `device_samples`, ADR 0069, por pessoa e
  horário): CPU do app por processo e a janela visível (`visible_pct`). Consultas
  abaixo.

### O motor da live no Windows (ADR 0136)

[ADR 0136](adr/0136-observabilidade-do-motor-da-live.md): cada amostra de `transmite` diz por
qual motor saiu. Tudo nulo em versões anteriores do app; aí vale o `codec_escolhido`.

| Coluna | O que é | Chromium |
|---|---|---|
| `engine` | `nativo` ou `chromium`, por amostra (a live que caiu tem as duas) | sim |
| `encoder`, `encoder_gpu` | o codificador em uso e a placa em que ele roda | só o codificador |
| `target_kbps` | a banda pedida ao codificador (a enviada é `bitrate_kbps`) | sim |
| `source_fps` | quadros novos/s que a tela ou o jogo entregou, antes de reduzir ao escolhido | nulo |
| `capture_ms` | do quadro aparecer na tela até a live pegá-lo | nulo |
| `convert_ms` | mandar a placa reduzir e converter (a espera dela aparece em `codec_ms`) | nulo |
| `drop_capture`, `drop_encode` | quadros perdidos no intervalo: sem textura livre; recusados pelo codificador cheio | nulo |

| Evento | Detalhe |
|---|---|
| `motor_caiu` | `quando · motivo · há quanto tempo · erro do driver`: `no ar · encoder_failed · 40 s · …`. Quando: `ao iniciar`, `no ar`, `ao recomeçar`. Em `helper_exit` (o processo morreu), o erro é o código de saída: `saiu com código 3221225477` = violação de acesso |
| `motor_nao_usado` | por que a live foi direto pelo Chromium: `falhou antes`, `consulta demorou`, `helper não respondeu`, `sem helper`, `windows antigo`. Só em versões antigas do app: `borda amarela`, `vp8`, `desligado` |
| `motor_recomecou` | a sala caiu e a mesma live voltou pelo motor (rede, não motor) |
| `encoder_recusado` | codificador tentado antes do que abriu: `NVENC H.264 1920x1080@60 · motivo` |
| `encoder_rapido` | a placa não acompanhou e o codificador trocou qualidade por velocidade |

**Mudou de significado** no motor nativo (filtre por `app_version`):

- `codec_ms`: era o tempo do WebRTC, com a espera antes do codificador; agora é só o tempo dentro dele.
- `capture_fps`: continua sendo o que chega ao WebRTC, já no ritmo escolhido e com as repetições da
  tela parada. Para saber o que a tela entregou, use `source_fps`.
- `transport`, `rtt_ms` e `jitter_ms`: vinham vazios do motor nativo; voltaram a ser preenchidos.
- `codec_escolhido`: `… | pediu: av1` só em versões antigas, que deixavam escolher o codec.
- Live vista só pela camada extra de 720p sai a 30 fps com 60 escolhidos: o painel compara com 30.
- O motor da sessão no painel é o da maior parte das amostras, não o do começo da live.

### O que o app Android manda (e o que não manda)

A mesma rota e o mesmo formato do desktop (`mobile/src/features/observability/`,
cópia adaptada), para a **call de voz**, a **live assistida** e a **tela
transmitida**, no mesmo ritmo (voz a cada 60 s, live a cada 20 s, num pedido
só). O timer só existe com a call em andamento; ao sair, uma última leitura
manda o fim. Fora de call não lê, não ouve e não manda nada.

| Campo | No Android |
|---|---|
| `os` | `Android 14` (a versão do sistema) |
| `app_version` | `0.1.<versionCode>`, diferente a cada APK (`mobile/plugins/appVersion.js`; vale também para os erros e o uso do app). `0.1.0` = APK de antes de 31/12/2026, sem como separar os builds |
| `target` | `android` |
| `device` | fabricante e modelo (`samsung SM-A515F`), do `Platform.constants` |
| `network` | `wifi`, `cellular-4g`, `cellular-5g`, `cellular`, `none`... (NetInfo); atualizado a cada envio |
| `gpu`, `cores` | vazio e 0 (sem API no React Native) |
| voz: RTT, perda, jitter, transporte, `concealed_pct`, `recv_loss_pct`, `connect_ms` | iguais ao desktop (o `getStats()` do libwebrtc nativo usa os nomes do W3C) |
| `connect_ms` | de "entrando" até a voz conectar (numa DM, conta do atender) |
| `conexao_falhou` | `entrando (acesso)`: o nosso servidor, só rede ou erro 5xx (sala trancada e sem permissão não contam); `entrando (voz)`: o LiveKit; `conectada: caiu`, `reconectando: caiu`. Não contam: sair, cancelar no meio da entrada, entrar em outro aparelho, ser tirado da sala pelo servidor |
| live: codec, placa/processador, resolução, fps, `capture_fps`, `recv_fps`, `codec_ms`, perda, jitter, congelamentos, pausa | iguais ao desktop; placa × processador pelo nome do MediaCodec quando o WebRTC não diz (`c2.qti...`, `OMX.Exynos...` = placa; `c2.android...`, `OMX.google...`, `libvpx` = processador) |
| `streamer_id` (live do helper nativo, `<id>:screen`) | o dono da live (sem o sufixo) |
| `target_fps`, `target_height` (minha tela) | a qualidade escolhida na transmissão; a altura é nula em "tela inteira" |
| degrau, trocas de degrau, reserva, `codec_escolhido` | não manda (o app não tem controlador, reserva nem escolha de codec) |
| ADR 0074: `qp`, perda e jitter na subida, nome do componente em `encoder_software`/`decoder_software` | iguais ao desktop |
| ADR 0074: `source_width`/`source_height` | da `media-source` (o tamanho que a captura entrega) |
| ADR 0074: `playout_synth_pct` | nulo: o WebRTC do Android não traz o `media-playout` (0 de 54 mil leituras) |
| ADR 0074: `surface`, `start_ms`, `dsp*`, `cam_*`, `live_falhou`, `pc_dormiu` | nulos/não manda: o Android não informa a superfície, o app não processa o microfone e ler a câmera e medir o início pediria código novo em `call/` |

A saída do áudio é a que a pessoa escolheu na chamada ou, sem escolha, a que o
AudioSwitch do LiveKit usa (Bluetooth > fone com fio > alto-falante > auricular).
Falha ou queda numa chamada sem sessão (a entrada falhou, ou acabou antes da
primeira leitura) vira uma sessão de voz só com os eventos e o fim; `call_id`
vazio = falhou antes de a chamada ter id. Sem falha, a chamada curta não gera sessão.

Não manda: bateria, temperatura, modo de economia, intensidade do sinal,
operadora, SSID, IP (ADR 0070, "Fora").

## Painel

`/observabilidade` no app (no navegador: `https://<app>/observabilidade`), só
para quem está em `dev_badge_users` ([como conceder](HOSPEDAGEM.md#badge-fundador-devs)).
O time chega pelo card na Área do time (botão do trilho, `/time`). É dividido em abas; a aba e o período ficam na URL, para
mandar o link de uma aba: `/observabilidade/<aba>?dias=7` (sem aba, abre a
primeira; períodos: 24 h, 3, 7 ou 14 dias, valendo para todas as abas).

- As abas Lives, Chamadas, Distribuição e Eventos têm um **filtro por app e versão** e dizem
  quantas sessões e pessoas entraram na conta (com aviso se o período passar do teto).
- **Lives** (`lives`): lives recentes (quem, quando, duração, codec, % na placa,
  % do tempo abaixo do alvo — fps < 80% do escolhido ou degrau abaixo do escolhido, sem
  contar tela parada, live sem ninguém assistindo nem, no motor nativo, jogo lento —,
  limitação por CPU/banda, espectadores, congelamentos por minuto e %
  decodificando no processador entre os espectadores) e as **piores lives e
  por quê** (de quem transmite e de quem assiste).
- **Chamadas** (`chamadas`): a **voz por app e versão** (tempo de voz ruim, reconexões por hora,
  falhas e tempo para entrar; as 5 versões mais novas de cada app com 5 pessoas ou mais) e as
  **piores chamadas e por quê** (voz das calls).
- **Servidor** (`servidor`): em blocos **VPS** (CPU com steal, RAM e swap, disco,
  rede, backup, último boot, banco), **API** (pedidos por minuto, 5xx, latência,
  rotas mais lentas e com erro, WebSockets, pool do banco, panics) e **LiveKit**
  (picos de saída, pessoas, perda na descida; banda e CPU). Ver
  [Servidor: API e VPS](#servidor-api-e-vps).
  O bloco LiveKit mostra também **sem coleta e reinícios do LiveKit** (`collection_gaps`, `livekit_restarts`).
  O coletor roda dentro do backend: quando o backend ou a VPS param não fica
  linha nenhuma (`up = false` só aparece com o backend de pé e o LiveKit fora, e
  não apareceu nenhuma vez de 11/11 a 25/11). Por isso 2 ou mais minutos
  seguidos faltando na `livekit_metrics` aparecem como "sem coleta" (início, fim,
  duração; o começo do período não conta). Buracos de 2–3 min logo depois de um
  merge na `main` são o deploy do backend. Reinício do LiveKit = o
  `livekit_started_at` (o `process_start_time_seconds` dele) mudou.
- **Distribuição** (`distribuicao`) por sistema, placa de vídeo, codec,
  conexão, fonte da live (monitor ou janela), motor da live (nativo ou Chromium) e versão do app; e, com as calls, por plataforma (desktop, web, android), rede e
  aparelho Android, com as 30 linhas de mais sessões por tabela. Cada linha traz quantas pessoas e, ao lado de cada média, a
  **mediana por pessoa** (`*_median`): de 11/11 a 25/11 uma pessoa só era 22% das
  horas assistidas e 27% dos congelamentos, e a média por placa ou sistema era,
  na prática, a dela.
- **Eventos** (`eventos`): as **quedas e falhas da voz do período inteiro**
  (`call_events`: `reconectou`, `conexao_falhou` e, quando o app passar a mandar,
  `retomou`; até 300; a falha na etapa de acesso aparece como "Sem acesso à
  chamada", não é queda) e os 100
  eventos mais recentes das lives e calls (quase todos congelamentos longos, ~310
  por dia: sem a lista à parte, as quedas da voz sumiam em poucas horas).
- **Erros** (`erros`): os erros do app agrupados (ver [Erros do app](#erros-do-app)).
- **Motor da live** (`motor`): motor nativo × Chromium lado a lado (lives, quedas, fps entregue ÷
  escolhido, tempo até começar, tempo e perda por etapa), onde o fps se perde, os motivos das quedas e
  recusas, e as mesmas contas por codificador, placa e versão. Só o app no Windows. Pedido próprio:
  `GET /api/obs/engine?days=N`. Ver [O motor da live no Windows](#o-motor-da-live-no-windows-adr-0136).
- **Alertas** (`alertas`): quando saiu o último resumo diário, o que está
  disparado agora, quantas vezes cada regra disparou no período (recorrência) e
  o histórico (regra, canal, gravidade, de quando a quando). Pedido próprio: `GET /api/obs/alerts?days=N`. Ver [Alertas](#alertas).
- **Uso** (`uso`): pessoas ativas, quantas voltam e quais funções são usadas ou
  esquecidas. Só totais, com períodos próprios (7 e 30 dias, campo `periods` da
  aba). Pedido próprio: `GET /api/obs/usage?days=7|30`. Ver [Uso do app](#uso-do-app).

Piores sessões: pontuação e os motivos prováveis, com a linha de números da
sessão (captura × codificado, chegam × decodificados, ms por quadro; na voz,
áudio sintetizado, perda recebida, minutos de voz ruim, tempo para entrar), a
linha da ADR 0074 (fonte, motor, QP, tempo até o ar ou o 1º quadro, congelamentos
de tela parada descontados; na voz, microfone, saída de áudio e câmera) e de
onde veio (plataforma, aparelho e rede). Motivos da ADR 0074: "Demorou para
entrar no ar" (≥ 5 s), "Primeiro quadro demorou" (≥ 3 s), "Processamento do
microfone engasga (PC de quem fala)" (≥ 1%, só com a saída de áudio boa), "Saída de áudio do PC falha (não é a
rede)" (≥ 1%) e "Câmera travando ou lenta" (< 15 fps ou ≥ 1 congelamento/min das
câmeras recebidas); os três da voz também somam na pontuação (1% ≈ um minuto
ruim; cada congelamento/min de câmera, 5). No Android, dois motivos a mais: "Caiu
com o app em segundo plano" e "Caiu ao trocar de rede" (só quando a voz
reconectou ou não conectou). São
**duas listas**, cada uma com o seu teto, porque as escalas não se comparam:
`worst_lives` (15, quem transmite e quem assiste: abaixo do alvo, congelamentos,
perda, CPU/banda, processador) e `worst_calls` (10, a voz). A voz pontua por
**minutos ruins** (minuto medido com áudio sintetizado ≥ 3% ou perda recebida ≥
5%) × 10, reconexões × 20 e falhas × 100, e não pela média da sessão (que dilui
um episódio longo: a pior call de 13/11, 48 minutos robotizados, ficava em 63º).
A `conexao_falhou` na etapa de **acesso** ("entrando (acesso)": chamada encerrada
ou sem permissão) não é queda: vai à parte (`access_failures`) e não pesa. O
campo antigo `worst` leva as duas listas juntas, para o app de antes.

As abas Lives, Chamadas, Servidor, Distribuição e Eventos usam o mesmo pedido
(`useSharedLiveReport`): trocar entre elas não busca de novo. A aba Servidor
busca também os blocos VPS e API (`GET /api/obs/server`, hook `useServerReport`).

**Aba nova** = uma entrada em
`frontend/src/renderer/src/features/observability/lib/panelTabs.tsx`
(`{ id, label, Component }`): `id` vira a URL, `Component` recebe `{ days }` e
busca os próprios dados (hook próprio, com os estados de carregando, sem
permissão e erro). Não precisa mexer no `router.tsx` nem na página.

O mesmo JSON: `GET /api/obs/lives?days=7&target=android&version=` (token de um dev).

O painel lê o resumo de cada sessão (`live_session_stats`, [ADR 0168](adr/0168-resumo-por-sessao-no-painel-das-lives.md)),
que o backend atualiza a cada 5 min e ao abrir o painel. Mudou uma conta do resumo
(`report_summary.go`)? Uma migration com `DELETE FROM live_session_stats` faz o backend refazer tudo.

## Alertas

Avisos no servidor dos devs ([ADR 0071](adr/0071-alertas-em-canais-do-servidor-dos-devs.md)).
Com `ALERTS_SERVER_ID` (id do servidor "Devs Salinha"), o backend garante no
boot a categoria **Monitoramento** com os canais de sistema `#alertas` (infra e
serviços), `#erros` (erros do app), `#qualidade` (calls e lives) e
`#resumo-diario` (o dia anterior em números), e escreve neles como **Salinha Bot**. Vazio = tudo
desligado (o padrão). Como ligar: [HOSPEDAGEM.md](HOSPEDAGEM.md#alertas-no-servidor-dos-devs).

**Como avisa**: uma mensagem ao disparar, uma se piorar (aviso → crítico), uma
ao normalizar ("Normalizou: … Durou X"), um lembrete a cada 6 h se continuar e
no máximo 10 mensagens por hora por canal (o resto só no log e no painel; o
crítico sempre passa).
**Aviso** é só a mensagem; **crítico** começa com `@all` e chega como push para
todos do servidor (respeitando o silenciar de cada um). O estado (incidente
aberto) fica em `alert_incidents`: reiniciar o backend não repete o aviso.

| Regra (`id`) | Canal | Aviso | Crítico | Normaliza |
|---|---|---|---|---|
| Backend subiu / ficou fora (`backend_down`) | alertas | a cada boot: versão e, sem parada limpa, de quando a quando ficou fora (pelo último minuto do `livekit_metrics`) | — | (evento) |
| Backend reiniciando sem parar (`restart_loop`) | alertas | — | 3 boots sem parada limpa em 10 min (os "backend no ar" de cada volta não saem) | menos de 3 em 10 min |
| CPU da máquina (`host_cpu`) | alertas | ≥ 85% por 5 min | ≥ 95% por 10 min | abaixo por 3 min |
| Memória da máquina (`host_mem`) | alertas | ≥ 85% por 5 min (sem swap, o kernel mata um processo quando ela acaba) | ≥ 93% por 2 min | abaixo por 3 min |
| Processo morto por falta de memória (`oom_kill`) | alertas | o kernel matou 1+ processo em 15 min (`oom_kill` do `/proc/vmstat`) | — | 1 h sem |
| LiveKit fora do ar (`livekit_down`) | alertas | `up = false` por 3 min | por 5 min | respondeu por 1 min |
| CPU do LiveKit (`livekit_cpu`) | alertas | ≥ 150% de uma vCPU por 5 min | — | abaixo por 3 min |
| Banco fora do ar (`database_down`) | alertas | quando volta: de quando a quando (3 pings de 15 s sem resposta) | — | (evento) |
| Serviço do systemd falhou (`unit_failed`) | alertas | `OnFailure=` de `concord-*`/`salinha-*` (backup, yt-dlp, firewall); a mesma unidade de novo em 1 h só vai para o histórico | — | (evento) |
| Voz sem conectar (`call_failures`) | qualidade | — | 3+ pessoas, e 10% de quem está em call, com `conexao_falhou` na etapa de mídia em 5 min | abaixo por 10 min |
| Voz reconectando em massa (`call_reconnects`) | qualidade | 4+ pessoas, e 10% de quem está em call, com `reconectou` em 3 min | — | abaixo por 10 min |
| Máquina congelada (`host_frozen`) | alertas | — | relógio de hardware mais de 1 min à frente do sistema (a VM foi pausada e voltou sem reiniciar), ou o relógio de parede saltou mais de 1 min sobre o monotônico; uma vez por congelamento, com início e fim estimados | (evento) |
| Disco da máquina (`host_disk`) | alertas | ≥ 80% por 15 min | ≥ 90% por 10 min | abaixo por 30 min |
| Inodes do disco (`host_inodes`) | alertas | ≥ 80% por 15 min | ≥ 90% por 10 min | abaixo por 30 min |
| Backup do banco (`backup_late`) | alertas | arquivo mais novo com mais de 26 h, ou com menos da metade do anterior (anterior ≥ 1 MB), por 10 min | — | em dia por 10 min |
| API com erro 5xx (`api_errors`) | alertas | ≥ 5% dos pedidos em 5 min (mín. 10 erros) por 8 min seguidos (erros se estendendo por 4 min ou mais), com a rota que mais errou | ≥ 25% (mín. 50 erros) por 10 min | abaixo por 10 min |
| Rajada de erros 5xx (`api_burst`) | alertas | 100+ respostas 5xx em 5 min, na hora (a queda de um ou dois minutos que a regra de cima não vê), com a rota que mais errou | — | abaixo por 30 min |
| Panic no backend (`api_panics`) | alertas | 1+ panic em 15 min | — | 30 min sem |
| API lenta (`api_slow`) | alertas | p95 do minuto ≥ 2 s (com 20+ pedidos; com menos, sem dado) por 5 min, com a rota mais lenta | ≥ 5 s por 10 min | abaixo por 5 min |
| Pool do banco no limite (`db_pool`) | alertas | os pedidos dos últimos 5 min (mín. 500) esperaram em média 200 ms por uma conexão | — | abaixo por 30 min |
| Conexões do Postgres (`db_connections`) | alertas | ≥ 80% do `max_connections` por 3 min | — | abaixo por 10 min |
| Certificado do site (`cert_expiring`) | alertas | o certificado https de `APP_URL`, `API_PUBLIC_URL` ou `PUBLIC_URL` vence em menos de 14 dias (o Caddy renova com 30); uma leitura por hora | menos de 3 dias | renovado |
| Swap crescendo (`host_swap`) | alertas | ≥ 512 MB e +256 MB em 30 min, por 10 min | — | parado por 30 min |
| CPU roubada pelo provedor (`host_steal`) | alertas | `steal` ≥ 10% por 10 min | — | abaixo por 10 min |
| Buffer de UDP estourando (`udp_buffer`) | alertas | 100+ `RcvbufErrors`+`SndbufErrors` em 5 min, por 8 min | — | abaixo por 15 min |
| Coleta parada (`collector_stalled`) | alertas | `api_metrics`, `host_metrics` ou `livekit_metrics` sem linha há 5 min, por 10 min (com o backend no ar) | — | em dia por 2 min |
| Capacidade das lives (`live_capacity`) | alertas | pico de saída do LiveKit nos últimos 7 dias ≥ 100 Mbps (teto de CPU perto de 130, medido na VPS de Dallas de 28 a 31/12/2026); lembra a cada 7 dias | — | pico da semana abaixo |
| Erro novo (`error_new`) | erros | cada grupo visto pela primeira vez (tipo, origem, versão, link da aba Erros), até 5 por hora; o resto numa mensagem só por hora | — | (evento) |
| Pico de erro (`error_spike`) | erros | um grupo atingindo 5+ pessoas, e 5% das conectadas, em 15 min | 8+ pessoas, e 15% das conectadas | abaixo por 30 min |
| Decodificador falhando em massa (`decoder_failing`) | qualidade | 4+ pessoas, e metade de quem está assistindo live, com `decoder_software` em 10 min | — | abaixo por 15 min |
| Live sem começar (`live_start_failures`) | qualidade | 2+ pessoas com `live_falhou` em 24 h (uma delas nas últimas 6 h), ou a mesma pessoa 5+ vezes em 1 h; não contam a falha que o Chromium assumiu, cancelar o seletor, parar no meio nem a janela que sumiu (`seletor · AbortError`) | — | abaixo por 10 min |
| Motor da live caindo (`live_engine`) | qualidade | em 24 h, 3+ pessoas com `motor_caiu` (uma delas nas últimas 6 h), ≥ 10% de quem usou o motor e ≥ 2× a fração por dia dos 7 dias anteriores a essas 24 h (se eles tiverem uso para comparar: 10+, cada pessoa contando uma vez por dia); conexão e token não contam | — | abaixo por 30 min |
| Lives muito abaixo do fps escolhido (`live_slow`) | qualidade | 2+ pessoas e ≥ 25% das medidas com a mediana abaixo de 45% do escolhido em 2 h (2 min medidos por live), por 10 min; tela parada, jogo lento e live sem ninguém assistindo não contam | — | abaixo por 20 min |

Os números estão em constantes no começo de cada `backend/internal/alert/rule_*.go`.
Os que contam pessoas são "um mínimo **e** uma fração de quem está usando"
([ADR 0167](adr/0167-medicoes-certas-e-alertas-que-acompanham-o-tamanho.md)): número fixo vira
rotina quando a Salinha cresce.
Os das três regras da live vêm do público real (de 22 a 26/12/2026, em média 16 pessoas
transmitindo por dia pelo app no Windows, e 1,2 em cada janela de 15 min):
[ADR 0136](adr/0136-observabilidade-do-motor-da-live.md). Regra com janela de 24 h
precisa pedir também um caso recente (`freshCase`), senão o incidente fica aberto, com
lembrete, horas depois de o problema acabar.
O LiveKit fora só avisa se ele respondeu alguma vez na última hora (sem o
Prometheus ligado ele estaria "fora" para sempre); fora há mais de 1 h, o
incidente fica aberto sem lembrete até ele voltar. Todo membro do servidor de
`ALERTS_SERVER_ID` vê os canais (canal de sistema não tem permissão própria):
use um servidor só dos devs. O backup que roda e não gera
arquivo cai em `backup_late` (idade do arquivo, coletada em `host_metrics`).

**Máquina congelada.** O provedor pausa a VM e a retoma sem reiniciar
(23/11/2026 por 8h21, 25/11 por 4h49): não há boot, e o relógio do sistema
volta atrasado pelo tempo da pausa até o `systemd-timesyncd` corrigir (até
34 min). A cada 30 s o backend compara `/sys/class/rtc/rtc0/since_epoch` (o
relógio de hardware, que o hipervisor mantém) com o do sistema e avisa logo na
volta; de reserva, o salto do relógio de parede sobre o monotônico (o que
sobra quando o NTP corrige). Enquanto o relógio está atrasado, as mensagens e
as linhas das tabelas saem com a hora errada; `systemctl restart
systemd-timesyncd` força a correção. Sem o arquivo (dev, Windows, contêiner)
ou com o relógio de hardware na hora local, só o salto vale. Consulta:
`SELECT started_at, ended_at, ended_at - started_at FROM alert_incidents WHERE
rule_id = 'host_frozen' ORDER BY started_at DESC;`

**Resumo diário** (`#resumo-diario`): às 8h de Brasília (ou quando o backend
voltar, se estava fora), uma mensagem com o dia anterior: pessoas e horas em
call, falhas de conexão e reconexões, lives e quantas ficaram abaixo do alvo
(metade das amostras com fps < 80% do escolhido ou degrau abaixo), pico de
saída, os 3 erros com mais pessoas, pedidos, 5xx e p95 da API (típico = mediana
dos minutos com 20+ pedidos), pico de CPU (e p95) e de memória, disco, se o
backup rodou e os alertas que dispararam. Só contagens, sem nomes. A marca do
dia fica em `alert_daily_summaries`; silenciar: `ALERTS_MUTED=daily_summary`.
A aba Alertas mostra quando saiu o último.

**Limite**: o alerta é postado pelo próprio backend, então **não avisa enquanto
a VPS, o backend ou o banco estão fora**: só quando voltam ("ficou fora de X a
Y"). Avisar na hora pede um monitor externo.

**Silenciar**: cada dev silencia o canal ou o servidor no app (vale para o
push do crítico também). Para desligar uma regra para todos, ponha o id em
`ALERTS_MUTED` no `/opt/concord/.env` (ex.: `ALERTS_MUTED=livekit_cpu,host_cpu`)
e reinicie o backend: a regra segue gravando no painel, só não posta.

**Criar uma regra**: um arquivo `backend/internal/alert/rule_<nome>.go` com o
construtor e uma linha na lista de `rules.go`:

```go
func diskRule(src diskSource) Rule {
	return Rule{
		ID: "host_disk", Title: "Disco da máquina", Channel: ChannelInfra, Tab: "servidor",
		Hold: Hold{Warning: 10 * time.Minute, Critical: 10 * time.Minute, Clear: 10 * time.Minute},
		Check: func(ctx context.Context, now time.Time) (Reading, error) {
			pct, err := src.DiskUsedPercent(ctx) // só a última linha
			if err != nil {
				return Reading{Level: LevelUnknown}, err
			}
			return levelFor(pct, limits{warn: 85, crit: 95}, "disco em %.0f%% (limite %.0f%%)"), nil
		},
	}
}
```

`Check` lê só as últimas linhas e diz o nível de agora (`LevelOK`, `LevelWarning`,
`LevelCritical` ou `LevelUnknown` sem dado); `Hold` é a histerese (quanto cada
nível precisa durar antes de valer) e o motor cuida do resto (estado, mensagens,
teto). A fonte nova entra na interface `Sources` de `rules.go`, implementada pelo
`Repository`. Acontecimento de uma vez (não uma condição) vai por
`Engine.Notify(Event{...})`. Os textos ficam em `messages.go` (ou no `Text` da
leitura) e precisam de aprovação. O teste da regra usa uma fonte falsa
(`rules_test.go`).

**Acontecimento ou tarefa com horário** (não uma condição): um vigia com
`Tick(ctx)` em `Runner.Watches` (`freeze.go`, `errorwatch.go`, `summary.go`).

**Consultas**: `SELECT rule_id, severity, started_at, ended_at, text FROM
alert_incidents ORDER BY started_at DESC LIMIT 50;` e `SELECT * FROM
backend_runs ORDER BY id DESC LIMIT 20;` (boots; `stopped_at` nulo = queda).

## Consultas prontas (psql)

Na VPS: `psql "$DATABASE_URL"`.

**Banda e CPU por hora (últimas 24 h):**
```sql
SELECT date_trunc('hour', minute) AS hora,
       round((sum(bytes_out) * 8 / 1e6 / nullif(sum(seconds), 0))::numeric, 1) AS mbps_saida,
       round((sum(bytes_in) * 8 / 1e6 / nullif(sum(seconds), 0))::numeric, 1) AS mbps_entrada,
       round(max(host_cpu_pct)::numeric) AS cpu_vps_max,
       round(avg(livekit_cpu_pct)::numeric) AS cpu_livekit_media,
       max(participants) AS pessoas_max
FROM livekit_metrics
WHERE minute > now() - interval '24 hours'
GROUP BY 1 ORDER BY 1;
```

**A banda acaba antes da CPU?** (minutos mais carregados)
```sql
SELECT minute, round((bytes_out * 8 / 1e6 / nullif(seconds, 0))::numeric, 1) AS mbps_saida,
       round(host_cpu_pct::numeric) AS cpu_vps, round(livekit_cpu_pct::numeric) AS cpu_livekit,
       participants, video_tracks_out
FROM livekit_metrics WHERE up
ORDER BY bytes_out DESC LIMIT 20;
```

**Perda: subida (quem transmite) × descida (quem assiste), por dia:**
```sql
SELECT date_trunc('day', minute) AS dia,
       round((100.0 * sum(packets_lost_in) / nullif(sum(packets_in) + sum(packets_lost_in), 0))::numeric, 2) AS perda_subida_pct,
       round((100.0 * sum(packets_lost_out) / nullif(sum(packets_out) + sum(packets_lost_out), 0))::numeric, 2) AS perda_descida_pct,
       sum(nack) AS nack, sum(pli) AS pli
FROM livekit_metrics WHERE up GROUP BY 1 ORDER BY 1;
```

**Lives recentes (quem transmitiu), com % abaixo do alvo e limitação:**
```sql
SELECT u.username, s.started_at, coalesce(s.ended_at, s.last_seen_at) - s.started_at AS duracao,
       mode() WITHIN GROUP (ORDER BY x.codec) AS codec,
       round(100 * avg(CASE WHEN x.hardware THEN 1.0 WHEN NOT x.hardware THEN 0.0 END)) AS na_placa_pct,
       round(100 * avg(CASE WHEN x.target_fps > 0 THEN
             CASE WHEN x.fps < 0.8 * x.target_fps OR x.step > 0 THEN 1.0 ELSE 0.0 END END)) AS abaixo_do_alvo_pct,
       round(100 * avg(CASE WHEN x.limitation = 'cpu' THEN 1.0 ELSE 0.0 END)) AS cpu_pct,
       round(100 * avg(CASE WHEN x.limitation = 'bandwidth' THEN 1.0 ELSE 0.0 END)) AS banda_pct,
       sum(x.step_changes) AS trocas_de_degrau, s.os, s.gpu
FROM live_sessions s JOIN users u ON u.id = s.user_id JOIN live_samples x ON x.session_id = s.id
WHERE s.kind = 'transmite'
GROUP BY s.id, u.username ORDER BY s.started_at DESC LIMIT 30;
```

**Quem assistiu cada live e como foi:**
```sql
SELECT t.username AS transmitiu, v.username AS assistiu, w.started_at,
       round((60.0 * sum(x.freezes) / nullif(sum(x.seconds), 0))::numeric, 2) AS congelamentos_min,
       round(avg(x.fps)::numeric) AS fps, round(avg(x.loss_pct)::numeric, 2) AS perda_pct,
       bool_or(NOT x.hardware) AS decodificou_no_processador,
       round(100 * avg(CASE WHEN x.paused THEN 1.0 ELSE 0.0 END)) AS pausada_pct,
       mode() WITHIN GROUP (ORDER BY x.transport) AS conexao
FROM live_sessions w
JOIN users v ON v.id = w.user_id JOIN users t ON t.id = w.streamer_id
JOIN live_samples x ON x.session_id = w.id
WHERE w.kind = 'assiste'
GROUP BY w.id, t.username, v.username ORDER BY w.started_at DESC LIMIT 50;
```

**Quantas conexões caem no TCP/TURN** (vale TURN/TLS na 443?):
```sql
SELECT transport, count(DISTINCT session_id) AS sessoes
FROM live_samples WHERE transport <> '' GROUP BY 1 ORDER BY 2 DESC;
```

**Quem decodifica/codifica no processador, por sistema e placa:**
```sql
SELECT s.kind, s.os, s.gpu, count(DISTINCT s.id) AS sessoes,
       round(100 * avg(CASE WHEN NOT x.hardware THEN 1.0 WHEN x.hardware THEN 0.0 END)) AS no_processador_pct
FROM live_sessions s JOIN live_samples x ON x.session_id = s.id
WHERE s.kind IN ('transmite', 'assiste')
GROUP BY 1, 2, 3 ORDER BY sessoes DESC;
```

**Distribuição por codec (o que as placas escolhem de fato):**
```sql
SELECT codec, count(DISTINCT session_id) AS sessoes, round(avg(fps)::numeric) AS fps,
       round(avg(bitrate_kbps)::numeric) AS kbps
FROM live_samples WHERE codec <> '' GROUP BY 1 ORDER BY 2 DESC;
```

**Onde os quadros da live se perdem** (captura → codificador → quem assiste):
```sql
SELECT u.username, s.kind, s.started_at, s.gpu,
       round(avg(x.target_fps)) AS alvo, round(avg(x.capture_fps)::numeric, 1) AS captura,
       round(avg(x.fps)::numeric, 1) AS fps, round(avg(x.recv_fps)::numeric, 1) AS chegam,
       round(avg(x.codec_ms)::numeric, 1) AS ms_por_quadro, sum(x.freezes) AS congelamentos
FROM live_sessions s JOIN users u ON u.id = s.user_id JOIN live_samples x ON x.session_id = s.id
WHERE s.kind IN ('transmite', 'assiste') AND x.seconds > 0
GROUP BY s.id, u.username ORDER BY s.started_at DESC LIMIT 30;
```

**Por que cada live saiu naquele codec:**
```sql
SELECT e.at, u.username, s.os, s.gpu, e.detail
FROM live_events e JOIN live_sessions s ON s.id = e.session_id JOIN users u ON u.id = s.user_id
WHERE e.type = 'codec_escolhido' ORDER BY e.at DESC LIMIT 30;
```

**Congelamentos de quem assiste × captura de quem transmite** (mesmo intervalo de 20 s;
todos os espectadores congelando juntos com perda 0 e a captura caindo = a origem é
a captura de quem transmite, não a rede nem o decodificador):
```sql
WITH tx AS (SELECT s.id, s.call_id, s.user_id, x.at, x.capture_fps, x.target_fps
            FROM live_sessions s JOIN live_samples x ON x.session_id = s.id
            WHERE s.kind = 'transmite' AND x.seconds > 0)
SELECT u.username AS transmitiu, date_trunc('minute', tx.at) AS minuto,
       round(avg(tx.capture_fps)::numeric, 1) AS captura, max(tx.target_fps) AS alvo,
       round(avg(x.freezes)::numeric, 1) AS congelamentos_por_20s,
       round(avg(x.loss_pct)::numeric, 2) AS perda, count(DISTINCT w.id) AS espectadores
FROM tx JOIN users u ON u.id = tx.user_id
JOIN live_sessions w ON w.kind = 'assiste' AND w.streamer_id = tx.user_id AND w.call_id = tx.call_id
JOIN live_samples x ON x.session_id = w.id AND x.seconds > 0 AND abs(extract(epoch FROM x.at - tx.at)) < 10
GROUP BY 1, 2 ORDER BY 2 DESC LIMIT 60;
```

**Captura abaixo do alvo por pessoa** (Windows: o capturador do Chromium baixa o fps
quando copiar o quadro custa caro; em 02/11/2026 metade das pessoas transmitia
abaixo de 80% do alvo, com `limitation = none`):
```sql
SELECT u.username, s.gpu, x.target_fps AS alvo, count(*) AS amostras,
       round(avg(x.capture_fps / x.target_fps)::numeric, 2) AS captura_sobre_alvo,
       round(stddev(x.capture_fps)::numeric, 1) AS oscilacao
FROM live_sessions s JOIN users u ON u.id = s.user_id JOIN live_samples x ON x.session_id = s.id
WHERE s.kind = 'transmite' AND x.seconds > 0 AND x.target_fps > 0 AND x.capture_fps > 0
GROUP BY 1, 2, 3 HAVING count(*) > 5 ORDER BY 5;
```

**Som da live** (app com a ADR 0047 em diante: `som: janela|sistema|nenhum` no fim
do `codec_escolhido`; cruzar com quem reclamou de voz duplicada):
```sql
SELECT e.at, u.username, substring(e.detail FROM 'som: (\w+)') AS som
FROM live_events e JOIN live_sessions s ON s.id = e.session_id JOIN users u ON u.id = s.user_id
WHERE e.type = 'codec_escolhido' AND e.detail LIKE '%som:%' ORDER BY e.at DESC LIMIT 30;
```

**Voz: quem ouve robotizado e por quê** (síntese com perda = rede; sem perda = PC):
```sql
SELECT u.username, s.os, s.started_at,
       round(avg(x.concealed_pct)::numeric, 2) AS sintetizado_pct,
       round(avg(x.recv_loss_pct)::numeric, 2) AS perda_recebida_pct,
       round(avg(x.loss_pct)::numeric, 2) AS perda_subida_pct,
       max(x.connect_ms) AS entrou_ms
FROM live_sessions s JOIN users u ON u.id = s.user_id JOIN live_samples x ON x.session_id = s.id
WHERE s.kind = 'call' GROUP BY s.id, u.username
ORDER BY sintetizado_pct DESC NULLS LAST LIMIT 30;
```

**Voz que não conectou, caiu, demorou ou foi refeita** (muitas ao mesmo tempo = servidor):
```sql
SELECT date_trunc('minute', e.at) AS minuto, e.type, count(*) AS quantas,
       string_agg(DISTINCT u.username, ', ') AS quem, min(e.detail) AS exemplo
FROM live_events e JOIN live_sessions s ON s.id = e.session_id JOIN users u ON u.id = s.user_id
WHERE e.type IN ('conexao_falhou', 'reconectou', 'entrada_lenta', 'entrada_abandonada')
GROUP BY 1, 2 ORDER BY 1 DESC LIMIT 50;
```

**Quanto a retomada (atualização no meio da call, crash, recarga) tira da call:**
```sql
SELECT e.at, u.username, e.detail AS buraco_e_versao
FROM live_events e JOIN live_sessions s ON s.id = e.session_id JOIN users u ON u.id = s.user_id
WHERE e.type = 'retomou' ORDER BY e.at DESC LIMIT 30;
```
Sessões de voz do app antigo que nunca conectaram aparecem sem transporte em
nenhuma amostra (`bool_and(transport = '')`).

**Buracos na coleta** (backend ou VPS fora) **e reinícios do LiveKit:**
```sql
SELECT prev + interval '1 minute' AS sem_coleta_desde, minute AS voltou, minute - prev - interval '1 minute' AS duracao
FROM (SELECT minute, lag(minute) OVER (ORDER BY minute) AS prev FROM livekit_metrics) m
WHERE minute - prev > interval '2 minutes' ORDER BY minute DESC;
SELECT minute, livekit_started_at
FROM (SELECT minute, livekit_started_at, lag(livekit_started_at) OVER (ORDER BY minute) AS antes
      FROM livekit_metrics WHERE livekit_started_at IS NOT NULL) m
WHERE livekit_started_at <> antes ORDER BY minute DESC;
```

**Eventos das últimas 24 h, por tipo:**
```sql
SELECT type, count(*) FROM live_events WHERE at > now() - interval '24 hours' GROUP BY 1 ORDER BY 2 DESC;
```

**Linha do tempo de uma live** (troque o id):
```sql
SELECT at, fps, target_fps, height, bitrate_kbps, limitation, step, backup, layers, transport
FROM live_samples WHERE session_id = '<id>' ORDER BY at;
SELECT at, type, detail FROM live_events WHERE session_id = '<id>' ORDER BY at;
```

**Android × desktop × web na voz** (ADR 0070):
```sql
SELECT s.target, s.network, count(DISTINCT s.id) AS sessoes,
       round(avg(x.concealed_pct)::numeric, 2) AS sintetizado_pct,
       round(avg(x.recv_loss_pct)::numeric, 2) AS perda_recebida_pct,
       round(avg(x.rtt_ms)::numeric) AS rtt_ms,
       count(*) FILTER (WHERE e.type = 'reconectou') AS reconexoes,
       count(*) FILTER (WHERE e.type = 'conexao_falhou') AS falhas
FROM live_sessions s
LEFT JOIN live_samples x ON x.session_id = s.id AND x.seconds > 0
LEFT JOIN live_events e ON e.session_id = s.id AND e.type IN ('reconectou', 'conexao_falhou')
WHERE s.kind = 'call' GROUP BY 1, 2 ORDER BY 3 DESC;
```

**Call no Android: o que aconteceu, na ordem** (segundo plano, troca de rede,
saída do áudio e quedas):
```sql
SELECT e.at, u.username, s.device, e.type, e.detail
FROM live_events e JOIN live_sessions s ON s.id = e.session_id JOIN users u ON u.id = s.user_id
WHERE s.target = 'android' AND e.type IN ('segundo_plano', 'primeiro_plano', 'rede_trocou',
      'rota_do_audio', 'reconectou', 'conexao_falhou')
ORDER BY e.at DESC, e.id DESC LIMIT 100;
```

**Leitura que demorou em segundo plano** (o JavaScript foi pausado: o serviço em
primeiro plano não segurou; a voz sai a cada 60 s):
```sql
SELECT u.username, s.device, x.at, x.seconds
FROM live_samples x JOIN live_sessions s ON s.id = x.session_id JOIN users u ON u.id = s.user_id
WHERE s.target = 'android' AND s.kind = 'call' AND x.seconds > 120
ORDER BY x.at DESC LIMIT 50;
```

### Sinais novos de mídia (ADR 0074)

```sql
-- Calibrar a "tela parada": congelamentos por faixa de bytes por quadro recebido
-- (o painel desconta abaixo de 1 000).
SELECT width_bucket(x.bitrate_kbps * 125.0 / x.recv_fps, ARRAY[250, 500, 1000, 2000, 4000, 8000, 16000]) AS faixa,
       count(*) AS amostras, sum(x.freezes) AS congel,
       round((60.0 * sum(x.freezes) / NULLIF(sum(x.seconds), 0))::numeric, 2) AS congel_min
FROM live_samples x JOIN live_sessions s ON s.id = x.session_id
WHERE s.kind = 'assiste' AND x.recv_fps > 0 AND x.at > now() - interval '7 days'
GROUP BY 1 ORDER BY 1;

-- Captura abaixo do alvo: a fonte, os bytes por quadro e a CPU do app no mesmo
-- minuto (device_samples, ADR 0069). Bytes por quadro pequenos = tela parada.
SELECT u.username, x.at, x.surface, x.source_height, x.capture_fps, x.target_fps,
       round(x.bitrate_kbps * 125.0 / NULLIF(x.fps, 0)) AS bytes_quadro,
       d.cpu_browser, d.cpu_renderer, d.cpu_gpu, d.sys_cpu_pct
FROM live_samples x
JOIN live_sessions s ON s.id = x.session_id
LEFT JOIN users u ON u.id = s.user_id
LEFT JOIN LATERAL (
  SELECT ds.* FROM device_samples ds JOIN device_sessions dv ON dv.id = ds.session_id
  WHERE dv.user_id = s.user_id AND ds.at BETWEEN x.at - interval '60 s' AND x.at + interval '60 s'
  ORDER BY abs(extract(epoch FROM ds.at - x.at)) LIMIT 1) d ON true
WHERE s.kind = 'transmite' AND x.capture_fps < 0.8 * x.target_fps AND x.at > now() - interval '1 day'
ORDER BY x.at DESC LIMIT 100;

-- Motor nativo × Chromium (pelo codec_escolhido), por sistema.
WITH m AS (
  SELECT e.session_id, CASE WHEN bool_or(e.detail LIKE 'nativo%') THEN 'nativo' ELSE 'chromium' END AS motor
  FROM live_events e WHERE e.type = 'codec_escolhido' GROUP BY e.session_id)
SELECT m.motor, s.os, count(DISTINCT s.id) AS lives, round(avg(x.fps)::numeric, 1) AS fps,
       round(avg(x.capture_fps)::numeric, 1) AS captura, round(avg(x.codec_ms)::numeric, 1) AS ms_quadro,
       round(avg(x.start_ms)) AS ms_ate_o_ar, round(avg(x.loss_pct)::numeric, 2) AS perda_subida
FROM m JOIN live_sessions s ON s.id = m.session_id JOIN live_samples x ON x.session_id = s.id
WHERE s.kind = 'transmite' GROUP BY 1, 2 ORDER BY 1, 2;

-- Motor nativo × Chromium por amostra (app com a ADR 0136): placa, codificador e versão.
SELECT x.engine, x.encoder, x.encoder_gpu, s.app_version, count(DISTINCT s.id) AS lives,
       round(avg(x.fps / x.target_fps)::numeric, 2) AS entregue, round(avg(x.source_fps)::numeric) AS fonte,
       round(avg(x.capture_ms)::numeric, 1) AS captura_ms, round(avg(x.codec_ms)::numeric, 1) AS codificador_ms,
       sum(x.drop_capture) AS perdidos_captura, sum(x.drop_encode) AS perdidos_codificador
FROM live_samples x JOIN live_sessions s ON s.id = x.session_id
WHERE s.kind = 'transmite' AND x.engine IS NOT NULL AND x.seconds > 0 AND x.target_fps > 0
GROUP BY 1, 2, 3, 4 ORDER BY 5 DESC;

-- Por que o motor caiu ou nem foi usado (últimos 7 dias).
SELECT e.type, split_part(e.detail, ' · ', 1) AS quando, split_part(e.detail, ' · ', 2) AS motivo,
       s.app_version, count(DISTINCT s.user_id) AS pessoas, count(DISTINCT s.id) AS lives
FROM live_events e JOIN live_sessions s ON s.id = e.session_id
WHERE e.type IN ('motor_caiu', 'motor_nao_usado', 'motor_recomecou', 'encoder_recusado', 'encoder_rapido')
  AND e.at > now() - interval '7 days'
GROUP BY 1, 2, 3, 4 ORDER BY 5 DESC;

-- Onde a live falha ao começar (etapa e erro).
SELECT split_part(e.detail, ' · ', 1) AS etapa, split_part(e.detail, ' · ', 2) AS erro,
       count(*), count(DISTINCT s.user_id) AS pessoas
FROM live_events e JOIN live_sessions s ON s.id = e.session_id
WHERE e.type = 'live_falhou' AND e.at > now() - interval '7 days'
GROUP BY 1, 2 ORDER BY 3 DESC;

-- QP por preset e codec (QP alto com o bitrate no teto = subir o teto).
SELECT x.codec, x.target_height, x.target_fps,
       width_bucket(x.qp, ARRAY[20, 25, 30, 35, 40, 50, 100]) AS faixa_qp,
       count(*), round(avg(x.bitrate_kbps)) AS kbps
FROM live_samples x JOIN live_sessions s ON s.id = x.session_id
WHERE s.kind = 'transmite' AND x.qp IS NOT NULL AND x.at > now() - interval '7 days'
GROUP BY 1, 2, 3, 4 ORDER BY 1, 2, 3, 4;

-- AV1: placas em que o L1T1 sai na placa e o L1T3 não.
SELECT s.gpu, s.os, count(*) AS lives, min(e.detail) AS exemplo
FROM live_events e JOIN live_sessions s ON s.id = e.session_id
WHERE e.type = 'codec_escolhido' AND e.detail LIKE '%(L1T1 placa)%'
GROUP BY 1, 2 ORDER BY 3 DESC;

-- Quedas da voz: o PC tinha acabado de acordar? O app estava visível?
SELECT e.at, u.username, e.type, e.detail,
       (SELECT max(z.at) FROM live_events z
         WHERE z.session_id = e.session_id AND z.type = 'pc_dormiu'
           AND z.at BETWEEN e.at - interval '2 min' AND e.at + interval '1 min') AS acordou_em,
       (SELECT ds.visible_pct FROM device_samples ds JOIN device_sessions dv ON dv.id = ds.session_id
         WHERE dv.user_id = s.user_id AND ds.at BETWEEN e.at AND e.at + interval '90 s'
         ORDER BY ds.at LIMIT 1) AS visivel_pct
FROM live_events e JOIN live_sessions s ON s.id = e.session_id LEFT JOIN users u ON u.id = s.user_id
WHERE e.type IN ('reconectou', 'conexao_falhou') AND e.at > now() - interval '7 days'
ORDER BY e.at DESC LIMIT 100;

-- Processamento do microfone por combinação ligada e sistema.
SELECT x.dsp, s.os, count(*) AS amostras, count(DISTINCT s.user_id) AS pessoas,
       round(avg(x.dsp_underrun_pct)::numeric, 2) AS atraso_pct,
       count(*) FILTER (WHERE x.dsp_underrun_pct >= 1) AS amostras_com_engasgo
FROM live_samples x JOIN live_sessions s ON s.id = x.session_id
WHERE s.kind = 'call' AND x.dsp IS NOT NULL AND x.at > now() - interval '7 days'
GROUP BY 1, 2 ORDER BY 5 DESC NULLS LAST;

-- Saída de áudio sintetizada com a rede limpa (o PC de quem ouve).
SELECT u.username, s.os, count(*) AS amostras, round(avg(x.playout_synth_pct)::numeric, 2) AS saida_pct,
       round(avg(x.recv_loss_pct)::numeric, 2) AS perda_recebida
FROM live_samples x JOIN live_sessions s ON s.id = x.session_id LEFT JOIN users u ON u.id = s.user_id
WHERE s.kind = 'call' AND x.playout_synth_pct >= 1 AND coalesce(x.recv_loss_pct, 0) < 0.5
GROUP BY 1, 2 ORDER BY 4 DESC LIMIT 30;

-- Câmeras: quem manda abaixo de 15 fps (e por quê) e congelamentos recebidos.
SELECT u.username, s.os, round(avg(x.cam_fps)::numeric, 1) AS fps, max(x.cam_height) AS altura,
       mode() WITHIN GROUP (ORDER BY x.cam_limitation) AS limitacao,
       sum(x.cam_freezes) AS congel_recebidos
FROM live_samples x JOIN live_sessions s ON s.id = x.session_id LEFT JOIN users u ON u.id = s.user_id
WHERE s.kind = 'call' AND (x.cam_fps IS NOT NULL OR x.cam_freezes IS NOT NULL)
  AND x.at > now() - interval '7 days'
GROUP BY s.id, u.username, s.os ORDER BY 3 NULLS LAST LIMIT 30;
```

## Onde agir (como ler)

| Sinal | Provável causa | O que fazer |
|---|---|---|
| `limitation = cpu` alto em quem transmite, `na_placa_pct` baixo | encoder por software | conferir placa/driver; codec que a placa codifica |
| `limitation = bandwidth` alto | upload de quem transmite | preset menor ou camada de 720p |
| perda na **subida** alta (`packets_lost_in`) | rede de quem transmite | idem; ver `transport` (TCP piora) |
| perda na **descida** alta em quem assiste | rede de quem assiste / banda da VPS | camada de 720p (simulcast); conferir `mbps_saida` perto do limite da VPS |
| `paused` / "pausada pelo servidor" | **não acontece** com a configuração atual do LiveKit (`congestion_control` padrão, sem `allow_pause`: o SFU só baixa de camada, nunca pausa; `paused` falso em 43 222 amostras de 11/11 a 25/11) | nada; o sinal segue gravado, mas saiu da pontuação e dos motivos do painel. Se ligar o `allow_pause`, volte a olhar |
| `decodificou_no_processador` em quem tem congelamentos | decodificador por software | driver (ex.: nvidia-vaapi-driver no Linux), codec mais leve |
| `backup` alto | alguém sem o codec principal | ver quem (SO/placa) e a ordem de codecs |
| muitas sessões `tcp`/`relay` | rede bloqueando UDP | TURN/TLS na 443 (relatório da investigação §3.8) |
| CPU da VPS > 80% ou `mbps_saida` no teto do plano | VPS no limite | VPS maior, teto de bitrate, simulcast |
| `capture_fps` < 80% do alvo, `limitation = none` | a captura do Chromium não entrega o fps | captura nativa (ADR 0031) ou outra fonte; codec/bitrate não resolvem |
| `fps` (codificado) < 80% da `capture_fps` em quem transmite | codificador não dá conta | preset menor ou outro codec para aquela placa |
| `codec_ms` (transmite) alto, mas `fps` ≈ `capture_fps` | **latência de fila** do codificador na placa, não gargalo (AMD entrega 49–55 fps com ~15 ms/quadro) | nada pelo codificador; se o fps está baixo, olhe a captura (`capture_fps` × alvo) |
| quem assiste: `recv_fps` ≫ `fps`, congelamentos | decodificador | tirar o codec da ordem para aquela placa/SO; driver |
| quem assiste: `recv_fps` baixo com perda 0 | não chega: quem transmite ou SFU | comparar com o `fps`/`capture_fps` de quem transmite e a pausa/camada |
| todos os espectadores congelam juntos, perda 0, e a `capture_fps` de quem transmite oscila | a captura do Chromium no Windows (cópia do quadro para a CPU + teto de 50% de CPU do capturador) | não é rede nem codec: captura nativa no Windows (marco 2 da ADR 0031) |
| `codec_escolhido` com "caiu no proc." ou "—" numa placa boa | marca de 7 dias (da placa, contada da primeira queda; ADR 0073) ou o Chromium sem encoder | esperar a marca vencer ou limpá-la; Linux/NVIDIA → motor nativo |
| `decoder_falhou` (quem assiste) | o H.265 chega e quase nada decodifica nesse aparelho. `decodificador caiu` = o da placa morreu; `sem decodificador` = o processo de vídeo do Windows caiu e a janela não cria outro | o app já agiu (ADR 0139): `reassinou` ou `passou para a reserva` (H.264). `espera a própria live` = quem assiste transmite pelo Chromium, e a reserva só vem quando essa live acabar. `oferta sem H.265 recusada` = o navegador não deixou tirar o H.265 da conexão, e por isso ele continua vindo. Confira o `fps` das amostras seguintes; se nem a reserva traz imagem, é bug. Muitos `reassinou` seguidos de `passou para a reserva` numa placa → rever a ordem de codecs |
| `concealed_pct` ≥ 3% com `recv_loss_pct` alto (app com a emenda de 25/11 da ADR 0032: a **menor** perda entre as vozes) | rede de quem ouve (todas as vozes perdem) | TCP/TURN? (o RED já está ligado) |
| `concealed_pct` ≥ 3% com `recv_loss_pct` baixo, e alguém da mesma call com `loss_pct` (subida) alto no mesmo minuto | subida de **quem fala**, não a rede de quem ouve | olhar a rede de quem fala (`loss_pct`, `transport`, web × desktop); versões anteriores à emenda somavam as vozes e culpavam o ouvinte |
| `concealed_pct` ≥ 3% sem perda (nem a de quem ouve, nem a subida de quem fala) | PC de quem ouve (CPU, DSP de áudio) | rever o custo do processamento local (ADR 0005) |
| vários `conexao_falhou` "entrando (mídia)" no mesmo minuto | servidor (IP anunciado, firewall, LiveKit) | conferir `LIVEKIT_NODE_IP`/portas; reverter a mudança |
| `conexao_falhou` de uma pessoa só, etapa mídia | UDP bloqueado na rede dela | TURN/TLS na 443 |
| `reconectou` em muitas sessões juntas | reinício/queda do LiveKit | não rodar `--infra` com gente na call |
| Android: queda logo depois de `segundo_plano`, ou amostra de voz com `seconds` ≫ 60 | o serviço em primeiro plano não segurou (economia de bateria do fabricante) | ver o aparelho (`device`); instrução para liberar o app da otimização de bateria ou rever o serviço (ADR 0030) |
| Android: queda junto de `rede_trocou` | troca de IP (Wi-Fi ↔ dados) | não é o servidor; ver se o LiveKit reconecta (`reconectou`) ou cai |
| Android: `concealed_pct` alto só com `rota_do_audio = bluetooth` | perfil de voz do fone Bluetooth (HFP) | não é a rede; orientar fone com fio/alto-falante |
| piora só numa `target` ou num `device` | o app/SDK daquela plataforma ou o aparelho | exceção de codec/qualidade para ele |
| `entrada_lenta` com o tempo na etapa **acesso** | nosso backend (token) lento | ver CPU/Postgres da VPS e o log do backend naquela hora |
| `entrada_lenta` com o tempo na etapa **sinal** | Caddy/WebSocket do LiveKit | conferir o proxy e o LiveKit; várias pessoas juntas = servidor |
| `entrada_lenta` com o tempo na etapa **mídia** | UDP/ICE da rede da pessoa | uma pessoa só: TURN/TLS na 443; várias: `LIVEKIT_NODE_IP`/portas |
| `rtt_ms` da voz ~157 ms | o normal do Brasil até Dallas (desde 21/12/2026) | nada; "Latência alta" começa em 300 ms |
| `entrada_abandonada` crescendo numa versão ou rede | entrada travando e a pessoa refazendo | ver a etapa no detalhe; reverter a versão ou investigar a rede |
| `retomou` com "versão X → Y" frequente ou buraco grande | a atualização com retomada tira a pessoa da call | rever quando o app instala a atualização (ex.: só ao sair da call) |
| `retomou` sem troca de versão | recarga ou crash do app no meio da call | cruzar com o relatório de erros do app naquela hora |
| quem assiste congela com < 1 000 bytes por quadro recebido (`static_freezes`) | **tela parada** (o Chromium não captura sem mudança) | nada; o painel já desconta. Se a faixa de 1 000–2 000 bytes também congela muito sem ninguém reclamar, suba o limite (`staticFrameSQL`) |
| `capture_fps` < 80% do alvo com bytes por quadro grandes e `source_height` ≥ 1440 | a captura de um monitor grande | preset por tamanho de monitor ou captura nativa (ADR 0031) |
| `capture_fps` baixo só com `surface = window` | a captura de janela do Chromium | sugerir capturar o monitor; captura nativa |
| `capture_fps` baixo com a CPU do app alta no mesmo minuto (`device_samples`) | CPU de quem transmite | captura nativa; preset menor |
| `loss_pct` (subida) alto em `transmite` | a rede de quem transmite | não é o servidor nem quem assiste: banda menor, cabo, TURN se for TCP |
| `qp` alto com `bitrate_kbps` no teto do preset | bitrate pouco para a imagem | subir o teto daquele preset (ou baixar resolução/fps) |
| `start_ms` (transmite) alto ou `live_falhou` na etapa `publicação` para muitos | servidor/SFU | ver o LiveKit e a VPS naquela hora |
| `live_falhou` `seletor · NotReadableError` | captura do sistema/driver | ver SO e placa da pessoa; motor nativo |
| `live_falhou` `seletor · AbortError` | quase sempre a janela escolhida sumiu (a pessoa a fechou) | nada; o alerta não conta. Cancelar o seletor não gera evento |
| `motor_caiu` concentrado numa placa (`encoder_gpu`) | driver ou codificador dela | ver o erro do driver no detalhe; tirar aquele codificador dessa placa |
| `motor_caiu` em várias placas logo depois de uma versão | a versão | comparar por versão na aba Motor da live e reverter |
| `motor_nao_usado` `falhou antes` alto | duas falhas seguidas tiram o motor por 10 minutos | ver o motivo em `motor_caiu` |
| `drop_encode` alto, `drop_capture` ≈ 0 | o codificador não acompanha | degrau menor ou outro codec para aquela placa |
| `drop_capture` alto | texturas presas no codificador ou no WebRTC | ver `codec_ms` no mesmo minuto |
| `source_fps` baixo sem perda | o jogo ou o vídeo tem menos quadros | nada |
| `live_falhou` `codec` | detecção de codec quebrou | `screenCodecSupport` / `encodingInfo` daquela placa |
| `start_ms` (assiste) alto | quadro-chave demorando no começo | PLI ao assinar, quadro-chave mais frequente no começo da live |
| `codec_escolhido` com `(L1T1 placa)` | o L1T3 barra o AV1 na placa | publicar AV1 sem camadas temporais nessas placas (ADR 0073, D4) |
| `decoder_software` com o mesmo componente em várias pessoas | aquele decodificador cai no processador | lista de placas/decodificadores conhecidos |
| queda da voz até 2 min depois de `pc_dormiu` | o PC dormiu | não é rede: não alarmar |
| queda com `visible_pct` = 100 no mesmo minuto (`device_samples`) | rede ou servidor, não o app escondido | olhar a rede da pessoa e o servidor |
| `dsp_underrun_pct` e `playout_synth_pct` altos juntos | a saída de áudio do PC (o relógio do microfone é o dela) | dispositivo ou driver de áudio, não o processamento |
| `dsp_underrun_pct` ≥ 1 com `playout_synth_pct` ≈ 0, concentrado num `dsp` (ex.: `voz:robo`) ou numa máquina | o processamento do microfone pesa no PC de quem fala | rever o custo (ADR 0005); sugerir desligar o supressor ou o modificador |
| `playout_synth_pct` ≥ 1 com `recv_loss_pct` ≈ 0 | o dispositivo/driver de áudio de quem ouve | não é rede: trocar a saída de áudio, driver |
| `cam_fps` < 15 com `cam_limitation = cpu` | a câmera pesa no PC de quem manda | preset menor de câmera |
| `cam_freezes` alto com a rede limpa de quem recebe | quem manda a câmera (CPU, upload) | ver o `cam_fps`/`cam_limitation` de quem manda na mesma call |

**Na VPS, se a perda na subida subir com lives pesadas:** o LiveKit avisa no
boot que o buffer de UDP é pequeno (425 984 × 5 000 000 sugeridos); confira
`grep -A1 '^Udp:' /proc/net/snmp` (coluna `RcvbufErrors`). Em 30/10/2026
eram 10 em 5 dias (sem efeito). Em 29/12/2026, das 22h às 23h, foram **735 mil
pacotes, 1,8% de tudo o que chegou**: voz picotando para todo mundo, por causa
da VPS. Como aumentar: [HOSPEDAGEM.md](HOSPEDAGEM.md#ajustes-da-máquina-vps).

## Servidor: API e VPS

Desde a [ADR 0067](adr/0067-metricas-da-api-e-da-vps.md) o backend guarda também a
saúde da API e da máquina, para responder o que aconteceu numa queda ou lentidão
(como os 16 minutos fora em 24/11/2026). Tudo lido pelo próprio backend (middleware
do gin, `runtime`, `pgxpool.Stat`, `/proc` e `statfs`), 14 dias de retenção.

| Tabela | De quanto em quanto | O quê |
|---|---|---|
| `api_metrics` | 1 min | pedidos, por classe (2xx, 3xx, 4xx, 5xx), latência p50/p95/p99/máx (ms, por baldes; o máx é exato), pedidos em andamento (agora e o máximo do minuto), **panics**, WebSockets abertos e quantos entraram/saíram, goroutines, heap e `Sys` do Go, ciclos e pausa de GC, pool do Postgres (em uso, ociosas, total, máximo, esperas por conexão e quanto tempo esperaram) |
| `api_route_metrics` | 5 min, até 20 rotas e a soma das outras em `(demais rotas)` | por rota (método + padrão do gin, ex. `GET /api/channels/:id/messages`, nunca a URL): pedidos, 4xx, 5xx, p50, p95, máx e tempo total; as com 5xx primeiro, depois as que mais gastaram tempo |
| `host_metrics` | 1 min | CPU (uso, `iowait`, `steal`), carga 1/5/15, RAM usada (%) e disponível, swap, disco da pasta de dados (usado/livre, %, inodes, leitura/escrita por segundo, % ocupado), rede da interface principal (bytes e pacotes por segundo, erros, descartes), erros UDP do kernel (`InErrors`, `RcvbufErrors`, `SndbufErrors`), CPU e memória do backend e do Postgres, tamanho do banco, conexões abertas e o `max_connections`, processos mortos por falta de memória (`oom_kills`), idade e tamanho do backup mais novo, hora do boot |
| `db_table_sizes` | 1 h | as 10 maiores tabelas (com índices) |

Fora da conta da API: `/healthz`, os downloads longos (`/updates/*`, mídia do chat) e
o `/rtc` do LiveKit. O `/ws` conta como conexão, não como pedido. `minute` é o
minuto da coleta (os números são do minuto anterior a ele); nas rotas, o fim da
janela de 5 min. Nulo = não deu para ler (ex.: Windows em dev). CPU de processo
em % da máquina inteira (100% = as 2 vCPUs). Um buraco nas duas tabelas = o
backend estava fora; `boot_at` mudou = a máquina reiniciou.

A **latência é a do servidor**: o tempo esperando a internet da pessoa (o corpo de um
envio chegando, uma resposta grande saindo) fica de fora (`internal/platform/clientwait`,
desde o ADR 0167). Antes, uma foto enviada por 4G lento aparecia como rota de 123 s.

**Percentil de um período** sai da soma das faixas de latência (`buckets`, 15 contagens por
linha), nunca da média ou do maior p95. No JSON do painel, `p50_ms` e `p95_period_ms` são os
de todos os pedidos do ponto; `p95_ms` continua sendo o do pior minuto. Linhas de antes da
migration 000327 não têm as faixas: nelas vale o que havia.

No **deploy**, o processo antigo grava o pedaço que faltava depois do último pedido, no mesmo
minuto (e janela de 5 min) em que o novo grava, e as linhas se somam.

Pedido que o cliente abandonou (fechou o app no meio) sai como **499** e conta como
4xx, não como erro do servidor; prazo esgotado e panic continuam 5xx
(`internal/platform/clientgone`). Antes de 26/12/2026 esses pedidos eram 5xx.

**Painel:** aba **Servidor** de `/observabilidade`, em blocos VPS, API e LiveKit.
O mesmo JSON: `GET /api/obs/server?days=7` (token de um dev).

### Consultas prontas (psql)

**O que aconteceu na última hora** (um buraco de minutos = backend fora):
```sql
SELECT a.minute, a.requests, a.status_5xx, round(a.p95_ms::numeric) AS p95_ms, a.panics,
       a.ws_open, a.db_in_use, a.db_waits, round(h.cpu_pct::numeric) AS cpu,
       round(h.steal_pct::numeric, 1) AS steal, round(h.mem_used_pct::numeric) AS ram,
       round(h.swap_used_mb::numeric) AS swap_mb, h.boot_at
FROM api_metrics a LEFT JOIN host_metrics h USING (minute)
WHERE a.minute > now() - interval '1 hour' ORDER BY a.minute;
```

**Buracos (backend fora) nos últimos 14 dias:**
```sql
SELECT minute AS voltou, minute - prev AS ficou_fora
FROM (SELECT minute, lag(minute) OVER (ORDER BY minute) AS prev FROM api_metrics) x
WHERE minute - prev > interval '2 minutes' ORDER BY minute DESC;
```

**Reinícios da máquina:**
```sql
SELECT DISTINCT boot_at FROM host_metrics WHERE boot_at IS NOT NULL ORDER BY 1 DESC;
```

**Rotas com mais 5xx e mais lentas (últimas 24 h):**
```sql
SELECT route, sum(requests) AS pedidos, sum(status_5xx) AS erros_5xx,
       round((sum(total_ms) / nullif(sum(requests), 0))::numeric, 1) AS media_ms,
       round(max(p95_ms)::numeric) AS p95_ms, round(max(max_ms)::numeric) AS max_ms
FROM api_route_metrics WHERE minute > now() - interval '24 hours'
GROUP BY 1 ORDER BY erros_5xx DESC, sum(total_ms) DESC LIMIT 20;
```

**API por hora (pedidos, 5xx, latência, pool):**
```sql
SELECT date_trunc('hour', minute) AS hora, sum(requests) AS pedidos, sum(status_5xx) AS erros_5xx,
       round(max(p95_ms)::numeric) AS pior_p95_ms, sum(panics) AS panics,
       max(ws_open) AS ws_max, max(db_in_use) AS banco_max, sum(db_waits) AS esperas_banco,
       max(goroutines) AS goroutines_max, round(max(heap_mb)::numeric) AS heap_mb_max
FROM api_metrics WHERE minute > now() - interval '24 hours' GROUP BY 1 ORDER BY 1;
```

**Quedas de WebSocket em massa** (todo mundo saindo no mesmo minuto):
```sql
SELECT minute, ws_open, ws_connects, ws_disconnects FROM api_metrics
WHERE ws_disconnects > 5 ORDER BY minute DESC LIMIT 30;
```

**VPS por hora (CPU, steal, RAM, swap, disco, rede):**
```sql
SELECT date_trunc('hour', minute) AS hora, round(avg(cpu_pct)::numeric) AS cpu, round(max(cpu_pct)::numeric) AS cpu_max,
       round(max(steal_pct)::numeric, 1) AS steal_max, round(max(iowait_pct)::numeric, 1) AS iowait_max,
       round(max(mem_used_pct)::numeric) AS ram_max, round(max(swap_used_mb)::numeric) AS swap_mb,
       round(max(disk_used_pct)::numeric) AS disco, round((max(net_tx_bps) * 8 / 1e6)::numeric, 1) AS mbps_saida_max,
       sum(udp_rcvbuf_errors) AS udp_rcvbuf
FROM host_metrics WHERE minute > now() - interval '24 hours' GROUP BY 1 ORDER BY 1;
```

**Quem come a máquina** (backend × Postgres; o LiveKit está em `livekit_metrics`):
```sql
SELECT date_trunc('hour', h.minute) AS hora, round(avg(h.cpu_pct)::numeric) AS vps,
       round(avg(h.backend_cpu_pct)::numeric, 1) AS backend, round(avg(h.postgres_cpu_pct)::numeric, 1) AS postgres,
       round(avg(l.livekit_cpu_pct / 2)::numeric, 1) AS livekit,  -- livekit_cpu_pct é % de 1 vCPU
       round(max(h.backend_mem_mb)::numeric) AS backend_mb, round(max(h.postgres_mem_mb)::numeric) AS postgres_mb
FROM host_metrics h LEFT JOIN livekit_metrics l USING (minute)
WHERE h.minute > now() - interval '24 hours' GROUP BY 1 ORDER BY 1;
```

**Backup e banco agora:**
```sql
SELECT minute, backup_at, now() - backup_at AS idade, pg_size_pretty(backup_bytes) AS backup,
       pg_size_pretty(db_size_bytes) AS banco, db_connections
FROM host_metrics ORDER BY minute DESC LIMIT 1;
SELECT table_name, pg_size_pretty(total_bytes) FROM db_table_sizes
WHERE hour = (SELECT max(hour) FROM db_table_sizes) ORDER BY total_bytes DESC;
```

### Onde agir (API e VPS)

| Sinal | Provável causa | O que fazer |
|---|---|---|
| buraco em `api_metrics` e `host_metrics`, `boot_at` igual | o backend caiu ou reiniciou | `journalctl -u concord-server` no horário; `panics` e `heap_mb`/`goroutines` subindo antes = vazamento ou panic |
| buraco nas duas tabelas e `boot_at` novo | a VPS reiniciou | painel do provedor; ver `swap_used_mb`/`mem_used_pct` antes |
| `steal_pct` > 10% por vários minutos | vizinho barulhento na VPS | abrir chamado no provedor ou trocar de plano/host |
| `iowait_pct` alto, `disk_busy_pct` perto de 100% | disco lento (backup, `VACUUM`, uploads) | ver o horário do backup; disco melhor |
| `mem_used_pct` > 90% e swap crescendo | RAM no limite | ver backend/Postgres/LiveKit/Maestro na consulta "quem come a máquina" |
| `disk_used_pct` > 85% ou inodes > 85% | disco enchendo | `du -sh /opt/concord/*`; uploads e backups antigos |
| backup com mais de 26 h | o timer do `pg_dump` não rodou | `systemctl list-timers`, `journalctl -u <backup>` |
| `status_5xx` numa rota | erro do servidor nessa rota | consulta "rotas com mais 5xx"; log do backend no minuto |
| `p95_ms` alto com `db_waits` > 0 | pool do Postgres esgotado | consultas lentas (`pg_stat_statements`), `db_max` |
| `p95_ms` alto sem espera no banco, CPU alta | CPU da VPS | ver quem come a máquina |
| `ws_disconnects` grande num minuto | reinício do backend/Caddy ou rede da VPS | conferir deploy no horário; `net_drops`/`net_errors` |
| `goroutines` ou `heap_mb` só sobem | vazamento no backend | `pprof`; comparar com o último deploy |
| `udp_rcvbuf_errors` subindo com lives pesadas | buffer de UDP do kernel pequeno (ver a nota do LiveKit acima) | `net.core.rmem_max` maior |

## Erros do app

Decisão, alternativas e tetos: [ADR 0068](adr/0068-relatorio-de-erros-do-app.md).
Um erro que antes ficava só no `console.error` do aparelho (ou no journal, no
caso de um panic do backend) vira uma linha agrupada no painel dos devs.

### O que é coletado

| Origem | De onde | O quê |
|---|---|---|
| `renderer` (desktop e web) | `window.onerror`, `unhandledrejection`, a tela "Algo deu errado" (`AppErrorBoundary`) e o erro de rota (`RouteErrorScreen`) | tipo, mensagem, pilha |
| `main` (Electron) | `uncaughtException`, `unhandledRejection`, `render-process-gone`, `child-process-gone`, saída inesperada do `concord-live`, `concord-audio` e do overlay | tipo, mensagem (processo, motivo, código de saída ou sinal), pilha; o renderer manda pela conta dele |
| `mobile` (Android) | `ErrorBoundary`, handler global do React Native (`ErrorUtils`), promessas rejeitadas | tipo, mensagem, pilha |
| `backend` | panic recuperado (`internal/platform/recovery`) | rota (`FullPath`, sem ids), valor do panic, pilha do Go |

Junto de cada erro: versão do app, SO (`Windows`, `Linux`, `Android <API>`…),
desktop/web/android, a tela (o **padrão** da rota: `/servers/:id/channels/:id`),
se estava em call ou em live, e quantas vezes repetiu desde o último envio. Ligado
à conta (como a telemetria); visitante não manda.

**Não vai**: erro de rede esperado (pedido que falhou, offline, `AbortError`,
erro devolvido pela nossa API, arquivo do app que não baixou), o aviso
`ResizeObserver loop`, erro cuja pilha começa numa extensão do navegador e script que
o navegador injeta na página (todos os quadros apontam a própria página, e não um
arquivo: a CSP não deixa código nosso rodar assim). Nunca
vão props, estado nem a pilha de componentes do React.

### O que é limpo (no aparelho e de novo no servidor)

Query string e fragmento das URLs (inclusive relativas, `/api/x?token=…`); tokens (`Bearer …`, JWT, sequências longas de
hex/base64, e no servidor a impressão de certificado do WebRTC) → `<token>`; e-mail → `<email>`; UUID → `<id>`; caminhos de usuário
(`C:\Users\<nome>`, `/home/<nome>`, `/Users/<nome>`) → `<user>`; texto entre aspas
com mais de 24 caracteres → `"…"`; a URL de cada quadro da pilha fica só com o
caminho dentro do app (`assets/index-abc123.js:1:23456`). Mensagem até 300 bytes,
pilha até 30 linhas e 4 KB.

### Agrupamento, tetos e retenção

- `app_error_groups`: um por erro distinto. A impressão digital (no servidor) é
  `sha256(origem, tipo, mensagem com números → N, 3 primeiros quadros sem linha
  e coluna e sem o hash do arquivo)`. Em JS o quadro é só o nome do arquivo (sem a
  função: o web e o Hermes são minificados e o nome muda a cada build); no Go, a
  função e o arquivo. Por isso erros diferentes no mesmo bundle, com o mesmo tipo e
  a mesma mensagem, caem no mesmo grupo. Guarda a primeira pilha, a primeira e a
  última vez e a primeira versão.
- `app_error_occurrences`: uma linha por (grupo, pessoa, hora, versão), com a
  contagem somada; tela, SO e call/live da última vez naquela hora.
- Aparelho: no máximo 10 erros a cada 30 s, repetição vira contagem, 50 erros
  distintos por sessão do app. Servidor: 6 pedidos/min e 120 erros/h por pessoa,
  1200/h no total; panic do backend gravado a cada 10 s (até 50 distintos).
- 14 dias, apagados pelo backend de hora em hora.
- **Fora do relatório**: `fatal error` do Go (ex.: `concurrent map writes`) derruba o
  processo sem passar pelo recover. Procure no journal quando `backend_runs` tiver uma
  linha sem `stopped_at`.

### Pilha traduzida

O build do renderer gera source maps **sem** o comentário `sourceMappingURL` e
sem o código-fonte dentro (`sourcesContent`); os `.map` saem da pasta do app
(não vão no instalador nem no app web) e o deploy os guarda em
`/opt/concord/sourcemaps/` (fora do que o Caddy serve; os de mais de 90 dias são
apagados). O backend traduz a pilha quando um dev abre o grupo
(`SOURCEMAPS_DIR`, padrão `/opt/concord/sourcemaps`). Não é traduzido: o main do
Electron (não é minificado, já se lê), o Android (Hermes; fica crua) e o backend
(o Go já dá arquivo e linha).

### Painel

Aba **Erros** de `/observabilidade` (só `dev_badge_users`): grupos ordenados por
pessoas afetadas e recência, com contagem, pessoas, primeira e última vez,
versões, sistemas e origem; filtros por origem e versão; selo "novo nesta
versão" (todas as ocorrências são da versão mais nova daquela origem). Abrir um
grupo mostra a pilha (traduzida quando dá), as telas e as últimas ocorrências.
O mesmo JSON: `GET /api/obs/errors?days=7&source=&version=` e
`GET /api/obs/errors/<impressão digital>?days=7`.

### Consultas prontas (psql)

**Erros que mais afetam gente (7 dias):**
```sql
SELECT g.source, g.kind, left(g.message, 80) AS mensagem,
       count(DISTINCT o.user_id) AS pessoas, sum(o.count) AS vezes,
       min(o.hour) AS primeira, max(o.last_at) AS ultima,
       string_agg(DISTINCT o.app_version, ', ') AS versoes
FROM app_error_groups g JOIN app_error_occurrences o USING (fingerprint)
WHERE o.hour > now() - interval '7 days'
GROUP BY g.fingerprint ORDER BY pessoas DESC, ultima DESC LIMIT 30;
```

**Erros novos desde ontem:**
```sql
SELECT fingerprint, source, kind, left(message, 80), first_seen, first_version
FROM app_error_groups WHERE first_seen > now() - interval '1 day' ORDER BY first_seen DESC;
```

**Erros por hora (para ver um pico ou um deploy ruim):**
```sql
SELECT o.hour, g.source, sum(o.count) AS vezes, count(DISTINCT o.user_id) AS pessoas
FROM app_error_occurrences o JOIN app_error_groups g USING (fingerprint)
WHERE o.hour > now() - interval '48 hours'
GROUP BY 1, 2 ORDER BY 1, 2;
```

**Um grupo por dentro (telas e versões):**
```sql
SELECT screen, app_version, os, target, in_call, in_live, sum(count) AS vezes
FROM app_error_occurrences WHERE fingerprint = '<impressão digital>'
GROUP BY 1, 2, 3, 4, 5, 6 ORDER BY vezes DESC;
SELECT stack FROM app_error_groups WHERE fingerprint = '<impressão digital>';
```

**Panics do backend por rota:**
```sql
SELECT o.screen AS rota, left(g.message, 80), sum(o.count) AS vezes, max(o.last_at) AS ultima
FROM app_error_groups g JOIN app_error_occurrences o USING (fingerprint)
WHERE g.source = 'backend' AND o.hour > now() - interval '14 days'
GROUP BY 1, 2 ORDER BY vezes DESC;
## O aparelho: o app está lento, travado ou pesado?

Decisão, alternativas e o que ficou de fora: [ADR 0069](adr/0069-metricas-do-aparelho.md).
Responde "o Salinha tá pesado/travou no meu PC" com números, sem olhar nada
fora do app.

### O que é coletado

| Tabela | De quanto em quanto | O quê |
|---|---|---|
| `device_sessions` | uma por abertura do app (renovada a cada envio) | SO, versão, web/desktop, placa de vídeo (renderer do WebGL), núcleos, memória total, **tempo para abrir** (`startup_ms`: do início até a lista de servidores chegar; só quem abriu já logado) e **aceleração por hardware** (`gpu_status`: `enabled`, `software`, `disabled`) |
| `device_samples` | **1 linha por minuto em call ou live, 1 a cada 5 min parado** (fecha antes quando o estado muda); enviadas em lote a cada ~5 min | estado (`parado`, `call`, `transmitindo`), assistindo live, jogo aberto (sim/não, só com a atividade ligada); % do tempo com a janela visível e com foco; **CPU do app** por processo (principal, renderer, GPU, outros; média, % da máquina) e o máximo do app; **memória** do app (média), do renderer e da GPU (máximo); helpers nativos (só Linux); **máquina**: CPU do sistema, memória livre (mínimo), carga (não existe no Windows), bateria, limite de velocidade da CPU do SO; **travadas**: atraso do laço de eventos (p95/máx), quadros longos (quantos, ms somados, o maior), interações lentas (≥ 200 ms) e a pior, memória do JS, janela que parou de responder (`hangs`), GPU que caiu; **rede do app**: RTT do batimento do WebSocket (mediana/máx) e latência da API (p50/p95, quantas) |

Desktop manda tudo; o **app web** manda só o que o navegador dá (travadas,
memória do JS, WebSocket, API, abertura, placa pelo WebGL): os campos do
processo principal e da máquina ficam vazios. Android não manda (ainda).
Visitante sem conta não manda. 14 dias (o backend apaga de hora em hora).

Como ler os números:

- `cpu_*` é **% da máquina inteira** (dividido pelos núcleos): numa máquina de 8
  núcleos, 12,5% = um núcleo cheio.
- O atraso do laço de eventos, os quadros longos e as interações **só contam
  com a janela visível** (escondida, o Chromium espaça os timers e isso não é
  travada); `visible_pct` diz quanto da linha foi medido. Travadas por minuto =
  `long_ms` / minutos visíveis. Atraso acima de 30 s é o aparelho suspenso e é
  descartado.
- "Visível" e "com foco" vêm do estado da janela do app (no desktop o main
  avisa; em call a Page Visibility diz sempre visível): minimizada ou na
  bandeja = escondida; visível sem foco (atrás do jogo) = visível.
- `speed_limit_pct` no Windows **não** diz que o sistema está freando a CPU: é uma
  estimativa do Chromium pelos núcleos ocupados (100 com 21% de uso, 50 com 58%, 34 com 78%). Não
  use para concluir calor ou bateria.
- `heap_mb` é o maior heap do JS da linha (lido a cada 2 s com a janela
  visível e no fechamento).
- `seconds` é a duração da linha; `at` é quando ela fechou.

### Painel

Aba **Dispositivos** do `/observabilidade` (só `dev_badge_users`), para 24 h,
3, 7 ou 14 dias. O mesmo JSON: `GET /api/obs/devices?days=7`. As médias são
pesadas pelo tempo (uma linha de 5 min vale cinco de 1 min).

- **Aparelhos mais pesados ou travados**: pessoa, sistema, placa, versão, os
  motivos prováveis em palavras e a linha de números.
- **Consumo típico por estado** (parado, em call, transmitindo): a linha de
  base para saber se um número é alto.
- **Por versão do app**: para ver se uma versão piorou.

| Motivo | Regra (no período) | O que fazer |
|---|---|---|
| A janela parou de responder | `hangs` > 0 | travamento de verdade: ver versão e o que estava aberto; reproduzir com `--perf-log` |
| Travadas longas | interface presa ≥ 1 s por minuto visível | perfilar a tela/versão (`--perf-log`); comparar com a linha de base |
| Sem aceleração por hardware | `gpu_status` software/disabled | driver, lista de bloqueio do Chromium, ou a GPU caiu e voltou por software |
| Placa de vídeo caiu | `gpu_crashes` > 0 | driver; cruzar com codec/placa nas lives |
| CPU alta do renderer em call | renderer ≥ 20% da máquina em call/live | o que a tela da call faz (vídeos, animações, DSP de áudio) |
| App pesado (CPU) | app ≥ 25% da máquina na média | ver por processo e por estado |
| Interface atrasada | atraso p95 ≥ 100 ms | idem às travadas |
| Cliques demorando | ≥ 5 interações ≥ 200 ms, e uma a cada 5 min visíveis | qual tela; perfilar |
| Memória do app alta | ≥ 1,5 GB na média | vazamento? `heap_mb` subindo ao longo da sessão |
| Pouca memória livre | no décimo pior dos momentos, < 10% ou < 1 GB livre | a máquina está no limite: o app pesa mais; não é bug |
| Máquina no limite (CPU) | CPU do sistema ≥ 85% | com o app baixo: outra coisa (jogo) ocupa a máquina |
| Rede do app lenta | RTT do WS ≥ 300 ms | rede da pessoa ou VPS (comparar com as métricas do servidor) |
| Abre devagar | abertura típica (mediana) ≥ 15 s | regressão de abertura na versão? disco lento? |

### Consultas prontas (psql)

**Quem está mais pesado (média do período, por pessoa e estado):**
```sql
SELECT u.username, x.state, count(*) AS linhas, round(sum(x.seconds) / 60) AS minutos,
       round(avg(x.cpu_browser + x.cpu_renderer + x.cpu_gpu + x.cpu_other)::numeric, 1) AS cpu_app,
       round(avg(x.cpu_renderer)::numeric, 1) AS cpu_renderer, round(avg(x.mem_app_mb)) AS mem_app_mb,
       round(min(x.sys_mem_free_mb)) AS livre_min_mb, s.os, s.gpu, s.app_version
FROM device_samples x JOIN device_sessions s ON s.id = x.session_id JOIN users u ON u.id = s.user_id
WHERE x.at > now() - interval '7 days'
GROUP BY u.username, x.state, s.os, s.gpu, s.app_version ORDER BY cpu_app DESC NULLS LAST LIMIT 30;
```

**Linha de base por estado (p50/p90 do app inteiro):**
```sql
SELECT state, count(*) AS linhas, count(DISTINCT s.user_id) AS pessoas,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY cpu_browser + cpu_renderer + cpu_gpu + cpu_other) AS cpu_p50,
       percentile_cont(0.9) WITHIN GROUP (ORDER BY cpu_browser + cpu_renderer + cpu_gpu + cpu_other) AS cpu_p90,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY mem_app_mb) AS mem_p50,
       percentile_cont(0.9) WITHIN GROUP (ORDER BY mem_app_mb) AS mem_p90
FROM device_samples x JOIN device_sessions s ON s.id = x.session_id
WHERE s.target = 'desktop' GROUP BY state ORDER BY state;
```

**Travadas por pessoa (só o tempo visível conta):**
```sql
SELECT u.username, s.app_version, s.gpu,
       round((sum(x.long_ms) / nullif(sum(x.seconds * x.visible_pct / 100) / 60, 0))::numeric) AS travada_ms_por_min,
       max(x.long_max_ms) AS maior_ms, percentile_cont(0.5) WITHIN GROUP (ORDER BY x.lag_p95_ms) AS atraso_p95,
       sum(x.hangs) AS parou_de_responder, sum(x.slow_inputs) AS cliques_lentos
FROM device_samples x JOIN device_sessions s ON s.id = x.session_id JOIN users u ON u.id = s.user_id
WHERE x.visible_pct > 0 GROUP BY u.username, s.app_version, s.gpu
ORDER BY travada_ms_por_min DESC NULLS LAST LIMIT 30;
```

**Uma versão piorou?** (em call, desktop):
```sql
SELECT s.app_version, count(DISTINCT s.user_id) AS pessoas, count(*) AS linhas,
       round(avg(x.cpu_browser + x.cpu_renderer + x.cpu_gpu + x.cpu_other)::numeric, 1) AS cpu_app,
       round(avg(x.mem_app_mb)) AS mem_mb, percentile_cont(0.5) WITHIN GROUP (ORDER BY x.lag_p95_ms) AS atraso_p95,
       sum(x.hangs) AS parou
FROM device_samples x JOIN device_sessions s ON s.id = x.session_id
WHERE x.state <> 'parado' AND s.target = 'desktop'
GROUP BY s.app_version ORDER BY s.app_version DESC;
```

**Sem aceleração por hardware ou GPU que caiu:**
```sql
SELECT u.username, s.os, s.gpu, s.gpu_status, s.app_version, sum(x.gpu_crashes) AS gpu_caiu
FROM device_sessions s JOIN users u ON u.id = s.user_id LEFT JOIN device_samples x ON x.session_id = s.id
GROUP BY u.username, s.id HAVING s.gpu_status IN ('software', 'disabled') OR sum(x.gpu_crashes) > 0
ORDER BY s.last_seen_at DESC;
```

**Máquina no limite × app pesado** (CPU do sistema alta com o app baixo = outra coisa):
```sql
SELECT u.username, x.state, x.game, round(avg(x.sys_cpu_pct)::numeric) AS cpu_sistema,
       round(avg(x.cpu_browser + x.cpu_renderer + x.cpu_gpu + x.cpu_other)::numeric, 1) AS cpu_app,
       round(min(x.sys_mem_free_mb)) AS livre_min_mb, bool_or(x.on_battery) AS bateria,
       min(x.speed_limit_pct) AS limite_cpu
FROM device_samples x JOIN device_sessions s ON s.id = x.session_id JOIN users u ON u.id = s.user_id
GROUP BY u.username, x.state, x.game HAVING avg(x.sys_cpu_pct) > 70 ORDER BY cpu_sistema DESC;
```

**Tempo para abrir, por versão:**
```sql
SELECT app_version, target, count(*) AS aberturas,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY startup_ms) AS p50_ms,
       percentile_cont(0.9) WITHIN GROUP (ORDER BY startup_ms) AS p90_ms
FROM device_sessions WHERE startup_ms IS NOT NULL GROUP BY 1, 2 ORDER BY 1 DESC;
```

**Rede do app (WS e API), por dia:**
```sql
SELECT date_trunc('day', at) AS dia, percentile_cont(0.5) WITHIN GROUP (ORDER BY ws_rtt_ms) AS ws_rtt,
       percentile_cont(0.9) WITHIN GROUP (ORDER BY ws_rtt_ms) AS ws_rtt_p90,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY api_ms_p50) AS api_p50,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY api_ms_p95) AS api_p95
FROM device_samples GROUP BY 1 ORDER BY 1;
```

**Volume (está dentro do previsto? ~170 linhas por pessoa por dia):**
```sql
SELECT date_trunc('day', at) AS dia, count(*) AS linhas, count(DISTINCT session_id) AS aberturas
FROM device_samples GROUP BY 1 ORDER BY 1;
```

## Uso do app

Quantas pessoas usam a Salinha, quantas voltam e quais funções ninguém usa. Decisão,
privacidade e alternativas: [ADR 0137](adr/0137-uso-do-app.md). Código:
`backend/internal/usageobs/`, `features/usage/` no desktop e no Android.

**Pessoa ativa** no dia (de Brasília): fez algo que o servidor registra (mensagem,
reação, entrar em chamada, buscar...) **ou** teve pelo menos um minuto de uso no app,
isto é, janela visível e em foco com clique, tecla, toque ou rolagem. App na bandeja,
minimizado ou parado não conta. Fora da conta: bots, visitantes e "Usuário removido".

### De onde sai cada número

| Origem | Como | Desde quando |
|---|---|---|
| `banco` | no fechamento do dia, lê o que já está gravado (`derive.go`) | 120 dias antes do primeiro boot; lives, 13 dias |
| `servidor` | middleware das rotas e eventos de call (`signals.go`), somados em memória e gravados a cada minuto | dia do deploy, em qualquer versão do app |
| `app` | `POST /api/obs/usage`, um lote a cada 5 min enquanto há uso | versão do app que já conta |
| `nenhuma` | a função está na lista, mas ninguém conta ("Ainda não medimos") | |

A lista de funções é fechada (`catalog.go`): nome fora dela é ignorado no `POST` e nunca
é gravado. Função nova no app = uma linha no `catalog.go` (com `Since`, para aparecer
como nova por 30 dias) e o nome dela em `features/usage/lib/usageCopy.ts`; se for do app,
também em `usageFeatures.ts` e um sinal em `usageSignals.ts` ou um `countUse('nome')`. Os
testes acusam o que faltar.

### Tabelas

| Tabela | O quê | Quanto tempo |
|---|---|---|
| `usage_people` | pessoa, dia, função e vezes | 31 dias; some com a conta |
| `usage_presence` | pessoa, dia, plataforma, última versão e minutos | 31 dias; some com a conta |
| `usage_active_totals` | pessoas ativas em 1, 7 e 30 dias, no total, por plataforma e por versão | 730 dias |
| `usage_feature_totals` | por função, em 7 e 30 dias: pessoas, vezes, quantas usaram de novo | 730 dias |
| `usage_signups` | contas criadas no dia e quantas voltaram | 730 dias |
| `usage_feature_since`, `usage_state` | desde quando cada função conta; último dia fechado | sempre |

O dia fecha 5 min depois da meia-noite, uma vez só, numa transação. O painel lê só as
tabelas de totais. Medido em 26/12/2026 num Postgres local com 1 milhão de mensagens e 3
mil pessoas: 120 dias de passado em 30 s, o pior dia em 375 ms, o painel em 3 ms e o
índice novo de `messages` com 24 kB.

### Como ler

- "Muito usadas" 40% ou mais das pessoas ativas; "uma parte" 15% a 40%; "pouco" 5% a 15%;
  "quase nunca" abaixo de 5%; "ninguém" zero, com a contagem cobrindo o período inteiro.
- Função nova (menos de 30 dias) e a que só aparece para alguns ficam em grupos próprios
  enquanto estiverem abaixo de 15%: número baixo ali não é rejeição.
- Função contada pelo app se compara só com quem tem um app que conta (e, se o Android não
  a conta, só com quem usa o computador).
- Tendência compara a **parte** das pessoas ativas, não o número: com a base crescendo,
  tudo "subiria". Menos de 20% ou de 2 pontos de diferença é "estável".
- `null` no JSON = menos de 5 pessoas, ou período ainda sem dado.

Limites conhecidos: antes do deploy só aparece quem fez algo que o banco guarda (quem só
lia não conta); mensagem apagada e favorito removido somem do passado; quem entra numa
call antes da meia-noite conta no dia em que entrou; as "vezes" de `desenho_na_live` são
traços; o Android não conta ver perfil, fundo da câmera e outras do computador.

### Consultas prontas (psql)

**O que uma pessoa pediu para ver (LGPD, acesso do titular):**
```sql
SELECT day, feature, times FROM usage_people WHERE user_id = '<id>' ORDER BY day, feature;
SELECT day, platform, app_version, minutes FROM usage_presence WHERE user_id = '<id>' ORDER BY day;
```

**O fechamento está em dia? (`closed_through` = ontem)**
```sql
SELECT first_day, signals_since, closed_through FROM usage_state;
```

**Uma função ao longo do tempo (30 dias que terminam em cada dia):**
```sql
SELECT f.day, f.people, f.times, round(100.0 * f.people / nullif(a.people, 0)) AS parte
FROM usage_feature_totals f
JOIN usage_active_totals a ON a.day = f.day AND a.days = f.days AND a.slice = 'todos'
WHERE f.feature = 'enquete' AND f.days = 30 ORDER BY f.day;
```
