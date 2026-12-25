# 0135. Live nativa no Windows: captura, encoder e envio em Rust, até 4K a 60 fps

- Status: aceito
- Data: 2026-12-24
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

- **Captura**: Windows.Graphics.Capture (janela e monitor), sem borda, com o relógio do próprio quadro. Quadro
  parado é repetido devagar. Em monitor HDR a captura é em ponto flutuante e convertida para SDR.
- **Tudo na placa**: a textura capturada é reduzida e convertida para NV12 (BT.709) por shader e entregue ao encoder
  sem passar pela memória do processador.
- **Encoder**: NVENC direto na NVIDIA; Media Foundation (MFT de hardware) em AMD, Intel e Qualcomm; processador por
  último. Ordem de codec: AV1, H.265, H.264 na placa e, sem placa, H.264 no processador.
- **WebRTC no comando**: o encoder entra na fábrica do `webrtc-sys` por uma interface C. Controle de banda, pedido de
  quadro-chave, camadas, retransmissão e estatísticas continuam sendo os do WebRTC.
- **Codec de reserva** (H.264) publicado só quando alguém na sala não decodifica o principal, como o SDK JS faz.
- **Som** pelo WASAPI (processo da janela, ou o sistema menos a Salinha), publicado pelo mesmo participante
  `<userId>:screen`, para o `SyncStreams` manter som e imagem juntos.
- **Prévia** da própria live: imagens pequenas mandadas pelo helper, sem baixar a própria live do servidor.
- **Qualidade**: até 3840×2160 a 60 fps.

Os três pacotes do SDK que mudamos (`webrtc-sys`, `libwebrtc`, `livekit`) ficam como `.patch` em
`native/concord-live/patches/windows/`, aplicados sobre a cópia do registro por `preparar-sdk.mjs`.

O Chromium continua sendo o caminho do app web e a reserva quando o helper falta ou falha.

## Protocolo (um JSON por linha)

`start` ganha, no Windows: `source` (`{"kind":"window","hwnd":n}` ou
`{"kind":"screen","index":n,"bounds":{x,y,width,height}}`, em pixels físicos), `codec` (`auto`, `av1`, `h265`,
`h264`), `audio`, `border`, `preview` e `appPid` (o processo da Salinha, deixado fora do som da tela).
Comando novo: `{"cmd":"preview","on":bool}`. Eventos novos: `preview` (`jpeg` em base64, `width`, `height`),
`source` (`minimized`) e o erro `capture_failed`. `ended` ganha o motivo `removed` (um moderador ou a perda da
permissão tirou o participante). `concord-live.exe capacidades` imprime `capabilities` e sai.
