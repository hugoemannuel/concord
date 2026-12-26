# 0135. Live nativa no Windows: captura, encoder e envio em Rust, até 4K a 60 fps

- Status: aceito
- Data: 2026-12-25
- Substitui, no Windows: a captura e o encoder do Chromium (ADR 0015, 0020, 0048, 0049, 0050), que ficam de
  reserva. Continua o [ADR 0031](0031-live-pelo-helper-rust.md) (Linux).

## Contexto

A live não chegava à qualidade pedida. Medido com a bancada nova (`scripts/bancada-live`, Ryzen 7 5700X, RTX 3070,
janela de teste a 60 fps, LiveKit local), pelo caminho do Chromium:

| Fonte | Quadros distintos no espectador | Latência média | Quem limita |
|---|---|---|---|
| 1440p60, jogo | 43,6 fps | 93 ms | captura (43 fps) |
| 1440p60, texto | 45,1 fps | 119 ms | captura (45 fps) |
| 4K60, jogo | 23,1 fps | 229 ms | captura (24 fps) |

O encoder da placa e a CPU sobram. O que falta é a captura: o Chromium copia cada quadro pela memória do processador
(ADR 0050). Não há ajuste nosso que resolva isso dentro do navegador.

## Opções consideradas

1. **Seguir no Chromium** com outros switches. Já esgotado nos ADRs 0048 a 0050.
2. **SDK Rust do LiveKit como está**: no Windows ele não tem encoder por placa.
3. **SDK Rust com quadros já codificados** (`NativeVideoSource::new_encoded`): sem camadas (simulcast), e qualquer
   quadro que o WebRTC descarta antes do encoder quebra a sequência e pede outro quadro-chave.
4. **SDK Rust com o nosso encoder ligado por dentro do WebRTC.** Escolhida.
5. **OBS/libobs embutido**: GPL e muito maior que o necessário.

## Decisão

O helper `native/concord-live` ganha o alvo `x86_64-pc-windows-msvc`, com LiveKit 0.15:

- **Captura**: Windows.Graphics.Capture (janela e monitor), sem borda no Windows 11, com o relógio do próprio quadro. Quadro
  parado é repetido devagar. Em monitor HDR a captura é em ponto flutuante e convertida para SDR.
- **Tudo na placa**: a textura capturada é reduzida e convertida para NV12 (BT.709) por shader e entregue ao encoder
  sem passar pela memória do processador.
- **Encoder**: NVENC direto na NVIDIA; Media Foundation (MFT de hardware) em AMD, Intel e Qualcomm; processador por
  último. Ordem de codec: AV1, H.265, H.264 na placa e, sem placa, VP9 no processador: 1080p60 com 12
  núcleos lógicos ou mais, 1080p30 (ou 720p60) com 8, 720p60 com 4 e 720p30 abaixo disso. Os núcleos só contam quando
  nenhum encoder da placa serve.
- **WebRTC no comando**: o encoder entra na fábrica do `webrtc-sys` por uma interface C. Controle de banda, pedido de
  quadro-chave, camadas, retransmissão e estatísticas continuam sendo os do WebRTC.
- **Codec de reserva** (H.264) publicado só quando alguém na sala não decodifica o principal, como o SDK JS faz.
- **Som** pelo WASAPI (processo da janela, ou o sistema menos a Salinha), publicado pelo mesmo participante
  `<userId>:screen`, para o `SyncStreams` manter som e imagem juntos.
- **Prévia** da própria live: imagens pequenas mandadas pelo helper, sem baixar a própria live do servidor.
- **Tela acesa**: o helper pede ao Windows que não apague o monitor enquanto a live dura, como o Chromium fazia. Com ele
  apagado não há imagem nova para capturar.
- **Qualidade**: até 3840×2160 a 60 fps, 25 Mbps. O motor liga sozinho em todo Windows 10 2004 ou mais novo; quem nunca
  escolheu começa na Fonte a 60 fps com placa, e em 1080p30 sem ela.

Os três pacotes do SDK que mudamos (`webrtc-sys`, `libwebrtc`, `livekit`) ficam como `.patch` em
`native/concord-live/patches/windows/`, aplicados sobre a cópia do registro por `preparar-sdk.mjs`.

O Chromium continua sendo o caminho do app web e a reserva quando o helper falta ou falha.

### Sem escolha de motor nem de codec

Decisão do dono em 26/12/2026: saíram a chave "Transmissão em alta qualidade (beta)" e a lista de codecs em Avançado. A
live sai sempre pelo motor nativo e pelo melhor codec que a placa faz, na ordem acima; o processador só entra se nenhuma
placa servir. O que estava salvo (motor desligado, VP8 ou outro codec) deixa de valer, para ninguém ficar preso a uma
opção que não aparece mais. O Chromium assume sozinho, e só nestes casos: Windows anterior ao 10 2004, helper ausente ou
sem resposta, e motor que falhou (duas vezes seguidas o deixam de fora por 10 minutos).

No Linux a chave também saiu, e continua a regra do [ADR 0031](0031-live-pelo-helper-rust.md): motor nativo com placa só
NVIDIA, Chromium nas outras. Quem tinha ligado a chave numa AMD ou Intel volta ao Chromium até o motor de lá ser medido
([live-nativa-linux.md](../live-nativa-linux.md)).

### Falhas

- **Antes da live**, com a sala ainda conectando, a placa codifica um quadro de verdade de cada vídeo (a principal, a
  camada de 720p e a reserva em H.264), com os três abertos juntos. Codec que falha passa para o próximo; sem lugar para
  a camada, a live sai sem ela; sem lugar para a reserva, ela vai pelo processador, em 720p30.
- **Placa que não chega ao tamanho pedido** (há as que listam o codec e param em 1080p): o ensaio desce para 1440p e
  1080p antes de ir para o processador. O limite do Media Foundation só se descobre abrindo um encoder de cada tamanho:
  perguntando (`MFT_SET_TYPE_TEST_ONLY`), o da NVIDIA aceita até 8192×8192 em H.264 e depois recusa. O helper conta ao
  app até onde vai o encoder que abriu (`max` em `published`), e as opções da live param aí.
- **No meio da live**, encoder que para ou placa que some (driver reiniciado) encerra o helper com `encoder_failed`, e o
  app segue pelo Chromium com a mesma fonte. O WebRTC não abre outro encoder sozinho: a imagem ficaria parada. Vale
  também para o encoder que recusa todos os quadros por 5 s sem dar erro.
- **Só o encoder principal segura a live.** A camada de 720p que para deixa de sair, e quem a via passa para a
  principal. Se todos estavam nela, o servidor já tinha parado a principal e ninguém teria imagem: depois de 30 quadros
  assim (1 s), o helper sai e o Chromium assume. A reserva em H.264 que para segue pelo OpenH264 do WebRTC
  (`CreateVideoEncoderSoftwareFallbackWrapper`), e o helper baixa a banda e o fps dela para o que um núcleo aguenta.
  Antes, qualquer uma das duas derrubava a live inteira.
- **Encoder que não reabre** (troca de fps em AMD e Intel, ou de modo): o helper fecha antes de abrir, porque há placa que
  só aceita uma sessão, e se o novo não abre volta ao que funcionava, sem tentar de novo até o próximo degrau. Se ele
  ficou em 30 fps com o degrau em 60, recebe metade da banda: com ela inteira, gastaria o dobro.
- **NVENC depois do Media Foundation**: aberto no mesmo processo, o encoder da NVIDIA no Media Foundation troca a versão
  da API que o driver guarda, e nem fechado a devolve. O NVENC passava a recusar abrir (erro 15) até o helper sair. Pedir
  a tabela de funções de novo (`NvEncodeAPICreateInstance`) resolve, sem afetar os encoders já abertos.
- **Quando o app desiste do motor**: só depois de duas falhas seguidas, e por 10 minutos; daí vale uma tentativa. Uma live
  que deu certo zera a conta. Antes, uma falha só valia até o app reabrir. A placa que não responde em 10 s à pergunta do
  que codifica também não vale mais como "não dá": o app pergunta de novo em 1, 5 e 15 minutos, e nenhuma live espera.
- **Rede que cai duas vezes seguidas**: ao reconectar, o SDK republica as faixas, e uma segunda queda nesse instante o
  fazia desistir delas e seguir conectado, com a live no ar sem nada. Faixa que falta por 15 s encerra o helper com
  `disconnected`, e o app recomeça a live na mesma fonte.
- **Sala que cai com a live no Chromium**: quem para a tela, a câmera e o microfone é o app, não o SDK
  (`stopLocalTrackOnUnpublish: false`). Paradas por ele na queda, as faixas voltavam mortas em "Tentar de novo", com o
  app dizendo que transmitia. Em troca, o app desliga a tela e a câmera quando a pessoa perde a permissão de transmitir,
  e para as cópias da captura que o SDK abre para o codec de reserva (`stopBackupCopies`): ele as esquece abertas, e uma
  só já mantém a tela sendo capturada.
- Quando o encoder ou a captura falham, o helper sai **sem se despedir** da sala. Com a despedida, quem assistia era
  tirado da live e tinha de clicar de novo; sem ela, o Chromium publica antes de o servidor notar a saída. O app também
  não avisa a sala de que a live parou, a não ser que o Chromium não consiga assumir.

### Janela que muda de tamanho

- O app manda a caixa do degrau, não o tamanho da janela: ela pode crescer no meio da live, e o helper nunca amplia.
- O helper repete `capturing` a cada tamanho novo, e o app refaz a banda e os degraus sem sair do degrau em que está.
- A camada de baixo e a reserva têm um tamanho máximo, que o WebRTC aplica a cada quadro (720 no lado menor e
  1920×1080). Com uma escala fixa, refeita a cada mudança, a escala antiga encontrava por um instante o tamanho novo: de
  3840×2160 para 360×800 saía uma camada de 120×266, que a placa recusa, e o motor caía. Live que começa em 720p ou
  menos não tem essa camada.
- A reserva recebe os quadros direto da captura. Lendo a faixa principal, ela ficava em 30 fps quando só a camada de
  baixo da principal estava em uso.

## Resultado

Mesma máquina e mesma bancada, os dois motores com o mesmo leitor no espectador. Cobertura = quantos quadros da fonte
chegaram a aparecer; VMAF do que chegou contra a fonte.

| Cenário | Motor | Quadros distintos | Cobertura | Latência média/p95 | Processador | VMAF |
|---|---|---|---|---|---|---|
| 4K60, jogo, 25 Mbps | Chromium | 20 a 27 fps | 35 a 46% | 239 a 291 ms | 0,9 a 4,2 núcleos | n/d |
| | nativo, NVENC | 59,9 fps | 100% | 64/73 ms | 0,32 | 100 |
| | nativo, Media Foundation | 60,0 fps | 100% | 56/62 ms | 0,31 | n/d |
| 1440p60, jogo, 14 Mbps | Chromium | 32,0 fps | 53% | 115/127 ms | 0,61 | 99,7 |
| | nativo, NVENC | 59,6 fps | 99% | 57/67 ms | 0,22 | 99,9 |
| | nativo, Media Foundation | 59,8 fps | 99% | 56/72 ms | 0,23 | 99,9 |
| 1440p60, texto | nativo, NVENC | 59,9 fps | 100% | 82/87 ms | 0,20 | 100 |
| 1080p60, jogo, 8 Mbps | nativo, NVENC | 59,8 fps | 100% | 53/60 ms | 0,24 | 98,9 |

No app de verdade (`scripts/e2e-native-live-win.mjs`), 1440p e 4K chegam a 60 fps a quem assiste; com o motor derrubado
no meio, o Chromium assume a mesma janela em 2,2 s.

Com a internet de quem transmite limitada (simulador UDP temporário, não versionado, com 40 ms de ida e volta):

| Situação | Motor | Quadros distintos | Latência média/p95 | Observação |
|---|---|---|---|---|
| 1440p60 em 8 Mbps | Chromium | 32 fps | 184/195 ms | |
| | nativo | 60 fps | 95/99 ms | 6 Mbps, sem perda |
| 4K60 em 5 Mbps | nativo | 60 fps | 90/129 ms | 3,8 Mbps, 2% de perda só nos 2 primeiros segundos |
| 4K60, cai de 30 para 6 Mbps no meio | Chromium | 9,7 fps | 374/713 ms | 3 congelamentos |
| | nativo | 60 fps | 96/104 ms | 1 congelamento |

Todos os degraus do app, com a banda de cada um, chegam ao tamanho e ao fps pedidos: 720p, 1080p, 1440p e 4K, a 30 e a
60, em NVENC e Media Foundation, H.264 e H.265, com a janela cobrindo ou não o monitor. Vale também para jogos a 75, 100,
165 e 400 fps na fonte e com a placa a 90%.

Janelas de lado ímpar ou fora de múltiplo de 4 (1367×767, 1920×1032): VMAF 100 no texto, sem reamostrar.

### Com a placa a 100% por um jogo

1440p60 a 14 Mbps, com o jogo em foco e sem limite de fps:

| Jogo | Motor | Live | Fps do jogo |
|---|---|---|---|
| Janela de teste, 71 fps sozinha | Chromium | 1,9 fps | −1,8% |
| | nativo, sem prioridade | 7,8 fps | −2,5% |
| | nativo | 59,8 fps | −5,8% |
| | nativo, memória da placa cheia | 60,0 fps | −5,2% |
| No Rest for the Wicked, 1440p | nativo, sem prioridade | 40 fps, 35 ms por quadro | |
| | nativo | 52 fps (todos os do jogo), 10 ms por quadro | sem diferença visível |
| Valorant, 1440p (placa a 50–68%) | Chromium | 32 fps | |
| | nativo | 60 fps | |

A live não passa do fps do jogo: se ele desenha 52 quadros por segundo, saem 52.

### Sem encoder na placa

Tudo no processador (Ryzen 7 5700X, 16 núcleos lógicos), jogo na tela:

| Cenário | Motor | Quadros distintos | Cobertura | Latência média/p95 | Processador | VMAF |
|---|---|---|---|---|---|---|
| 1080p60, 8 Mbps | Chromium, H.264 | 44,9 fps | 75% | 83/97 ms | 1,39 núcleo | 64,0 |
| | nativo, VP9 | 59,8 fps | 99% | 53/63 ms | 2,08 | 84,5 |
| 1080p30, 5 Mbps | Chromium, H.264 | 23,8 fps | 79% | 170/187 ms | 1,24 | 73,9 |
| | nativo, VP9 | 30,0 fps | 100% | 51/60 ms | 1,07 | 87,1 |
| 720p60, 4,5 Mbps | Chromium, H.264 | 54,4 fps | 91% | 62/75 ms | 0,92 | 79,7 |
| | nativo, VP9 | 59,8 fps | 100% | 42/47 ms | 1,28 | 82,9 |

Computador mais fraco, simulado prendendo o transmissor e a fonte a menos núcleos, metade deles tomada por um laço sem
fim (`medir.mjs --nucleos N --ocupados M`):

| Núcleos lógicos | Cenário | Quadros distintos | Processador |
|---|---|---|---|
| 4, 2 ocupados | 720p60 | 60,0 fps | 1,79 |
| 4, 2 ocupados | 1080p30 | 30,0 fps | 1,55 |
| 8, 4 ocupados | 720p60 | 59,8 fps | 1,69 |
| 8, 4 ocupados | 1080p30 | 30,0 fps | 1,39 |
| 8, 4 ocupados | 1080p60 | 53,0 fps | 2,52 |
| 12, 6 ocupados | 1080p60 | 53,8 fps | 2,50 |
| 4, 2 ocupados, **com placa** | 4K60 | 59,8 fps | 0,20 |

No processador, 1440p30 também cabe (VMAF 95, 2,2 núcleos), mas 1440p60 não (43 fps): ficou de fora por ser um caso
raro. O AV1 (libaom) dá em 1080p30 a mesma imagem do VP9 com o triplo do processador (3,2 núcleos).

## O que as medições mudaram

- **NVENC**: até 300 milhões de pixels por segundo (1440p60), preset P4 em duas passadas; acima disso (4K60), P1, porque o
  P4 só fazia 67 fps em 4K. AQ desligado e buffer de 8 quadros: mais VMAF nos dois casos. Se a placa não acompanha (10%
  dos quadros recusados em 120), o encoder reabre no preset rápido. Depois de 1 minuto sem recusar nenhum, volta ao
  normal no próximo quadro-chave que alguém pedir (ou em mais 4 minutos): reabrir custa um. Se não aguenta 10 minutos, a
  espera dobra, até 15. Na RTX desta máquina, trocar de encoder no ar deixa até 33 ms entre dois quadros no NVENC e até
  84 ms no Media Foundation, sem perder nenhum.
- **Media Foundation**: os ajustes entram antes dos tipos de mídia. Depois deles o driver os ignorava, e saía um
  quadro-chave por segundo (H.265 a 6 Mbps foi de VMAF 83 para 89,9).
- **Taxa variável (G-Sync) numa janela que não cobre o monitor**: o Windows entrega uma fonte de 60 por segundo em
  rajadas, com 2 a 48 ms entre quadros. O marcador de ritmo descartava os colados, e só 83% dos quadros chegavam. Ele
  passou a olhar a média, e cada quadro leva a hora do ritmo da fonte: 99% chegam, o tremor entre eles cai de 8,2 para
  1,7 ms e a latência não muda.
- **Taxa variável na janela em foco**: com o intervalo mínimo da captura em 1 ms, o Windows pulava um quadro sim, outro
  não, e um jogo a 60 fps chegava a 38. Com 100 ns chegam os 60, e os de um jogo a 100 ou 165 fps também.
- **Um quadro lento do jogo** (83 ms numa fonte de 60 por segundo) levava a hora dos quadros 150 ms para o futuro. O WebRTC
  corta a hora futura e guarda o desvio: o som ficava uns 90 ms atrasado até o fim da live. Agora o marcador de ritmo volta
  à hora real assim que a fonte acelera, e o som não sai do lugar.
- **Engasgo do PC no meio do som**: o SDK cobre com silêncio o que não chegou, e o som atrasado vinha todo depois. Quatro
  engasgos (30, 60, 100 e 200 ms) somavam 136 ms de atraso até o fim da live. O que passa meio segundo sem sair da fila é
  descartado, e o atraso volta a 37 ms.
- **Fonte mais lenta que o degrau no Media Foundation**: o encoder divide a banda pelo fps com que abriu, e um jogo a 30 no
  degrau de 60 usava só metade. A banda pedida sobe na mesma proporção, como no Chromium.
- **De 30 para 60 fps no ar**: o WebRTC monta o limitador de fps de cada camada uma vez só, ao abrir o encoder. A live que
  começava em 30 seguia em 30, ou, sem a camada de 720p, ia a 60 gastando uma vez e meia a banda. Agora o WebRTC sempre
  ouve 60, a captura dá o ritmo e o motor conta o fps do degrau aos encoders. O do Windows, que só o lê ao abrir, reabre.
- **Início da live**: o WebRTC limitava a sondagem da rede a 5 Mbps, e a live levava 11 s para chegar a 25. Com o limite
  subido só na live, chega na primeira amostra.
- **Processador**: no modo de tela do WebRTC o OpenH264 leva 56 ms por quadro em 1080p e o VP9 descarta quadros; fora
  dele, 31 ms e nenhum descarte. O VP9 fica com a melhor imagem que ainda cabe em dois núcleos.
- **Velocidade do VP9**: a do WebRTC é a 7. Na 8 (até 1440×1000) e na 9 (acima disso) ele gasta de 15 a 30% menos, a
  imagem não piora (720p60 foi de VMAF 80,5 para 82,9), e 1080p60 sobe de 53 para 60 fps. Vai pelo ajuste do próprio
  WebRTC (`WebRTC-VP9-PerformanceFlags`). Subir a prioridade do processo não ajudou com o processador ocupado.
- **Placa a 100% por um jogo**: o Windows dá a vez ao programa em foco. Cada envio da live à placa esperava na fila, e a
  live de 60 fps saía a 40. O motor agora pede a prioridade máxima da placa para o processo
  (`D3DKMTSetProcessSchedulingPriorityClass`, a mesma chamada do OBS e do Sunshine). Ela só vale para o dispositivo criado
  **depois** do pedido e não precisa de administrador. A "alta", que o OBS usa com o agendamento por hardware ligado, não
  mudou nada com ele ligado. Nas placas da Intel fica a normal, como no OBS.
- **Prévia com a placa cheia**: cada uma segurava a thread da captura por dezenas de ms, e a live perdia um quarto dos
  quadros. Agora ela fica com no máximo 5% do tempo dessa thread e sai mais espaçada quando a placa está lotada.
- **Driver travado**: a NVIDIA tem um defeito conhecido, sem correção, em que a prioridade máxima com a memória da placa
  quase cheia pode travar o encoder. Não aconteceu nos testes (7,2 a 7,5 dos 8 GB ocupados, agendamento por hardware
  ligado, três lives, a maior de 40 s). Se acontecer, um vigia (`win/freeze.rs`) percebe a chamada que não volta em 5 s e encerra o motor,
  à força se preciso, e o Chromium assume. Travando o driver de propósito em três pontos, o app foi avisado em 5 a 8 s.

## Limites conhecidos

- Medido só em NVIDIA (NVENC e o Media Foundation da NVIDIA). AMD, Intel, Qualcomm, AV1 e HDR têm o caminho pronto e
  testes de unidade, mas nenhum foi medido em aparelho de verdade. A reserva é o Chromium.
- 4K foi medido com uma janela de 3840×2160 num monitor de 1440p.
- Num PC com duas placas vale o encoder da que desenha o monitor, onde a imagem já está, mesmo que a outra tenha um codec
  melhor. A outra só assume se a do monitor não oferecer nenhum, com uma cópia a mais entre as duas. Não foi medido.
- Sem encoder na placa, os limites por núcleos vêm de um processador rápido (Zen 3). Um antigo, com os mesmos núcleos,
  pode ficar abaixo do fps pedido.
- Quem assiste continua decodificando no Chromium.
- No Linux, trocar a qualidade com a live no ar ainda não muda a banda nem o fps:
  [live-nativa-linux.md](../live-nativa-linux.md).
- No Windows 10 o sistema desenha uma borda amarela na tela de quem transmite, como já fazia na captura do Chromium.
  Quem ligou "Ocultar borda amarela ao transmitir" também vê: a opção só vale na captura do Chromium, e só aparece
  quando é ele que transmite.
- O Firewall do Windows não pergunta nada desde a 0.8.0. Na 0.7.11 ele perguntava na primeira live, porque o WebRTC do
  `concord-live.exe` escutava numa porta TCP por endereço de rede; a fábrica de sockets de
  `patches/windows/webrtc-sys/include/livekit/outbound_socket_factory.h` recusa a escuta, e seguem o UDP e o TCP de saída
  (medido só com TCP: 1440p a 60 fps, sem porta de escuta). Com o servidor no próprio PC a conexão fecha antes de o WebRTC
  chegar ao TCP: para ver o aviso, o teste precisa de um servidor só com TCP (`force_tcp`) e do programa numa pasta nova.
- O `salinha.exe` perguntava na primeira chamada, por escutar na porta 5353 do mDNS, que o Chromium usa para esconder o
  endereço da rede local. No Windows a função fica desligada (`chromiumFeatures.ts`, `NO_MDNS`). Em troca, a página de um
  plugin enxerga por WebRTC o endereço local da pessoa (192.168.x.x), que antes vinha disfarçado. Não achamos como
  escondê-lo só dela: o `webrtc 'block'` da CSP não tem efeito neste Chromium, e as políticas de IP valem para a janela
  inteira, a chamada junto. A janela de jogos, que é separada, usa `default_public_interface_only`.
- No app do celular, quem assistia pode ter de abrir a live de novo quando o Chromium assume: ele larga a transmissão da
  pessoa quando qualquer imagem dela sai da sala.
- Cada live nativa ocupa um lugar da sala (o participante `<userId>:screen`), e o LiveKit aceita 25. Sala cheia recusa o
  helper e a live sai pelo Chromium. Subir o limite reiniciaria o LiveKit e derrubaria as chamadas: fica para uma
  manutenção.
- O `Cargo.lock` é um só: com o SDK 0.15 do Windows, o `webrtc-sys-build` foi de 0.3.21 para 0.3.22, e o helper do Linux
  passou a usar outro libwebrtc pronto (webrtc-a545de4 → webrtc-a6e4448). Quem confere é o job `linux` do CI.

## Protocolo (um JSON por linha)

`start` ganha, no Windows: `source` (`{"kind":"window","hwnd":n}` ou
`{"kind":"screen","index":n,"bounds":{x,y,width,height}}`, em pixels físicos), `codec` (`auto`, `av1`, `h265`,
`h264`), `audio`, `border`, `preview` e `appPid` (o processo da Salinha, deixado fora do som da tela).
Comando novo: `{"cmd":"preview","on":bool}`. Eventos novos: `preview` (`jpeg` em base64, `width`, `height`),
`source` (`minimized`) e os erros `capture_failed` e `encoder_failed`. `published` ganha `max` (`width`, `height`, `fps`). `ended` ganha o motivo `removed` (um moderador ou a perda da
permissão tirou o participante). `concord-live.exe capacidades` imprime `capabilities` e sai.
