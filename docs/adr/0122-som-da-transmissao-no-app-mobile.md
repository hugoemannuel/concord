# 0122. Levar o som do aparelho na transmissão de tela do app, por uma segunda conexão

- Status: proposto
- Data: 2026-12-23

## Contexto

O [ADR 0027](0027-transmissao-de-tela-no-app-mobile.md) deixou a transmissão de tela do app sem som. Na prática,
quem compartilha um filme pelo celular manda um filme mudo. O SDK do LiveKit para React Native não captura o som do
aparelho (conferido até a 3.2.0): só o SDK Android nativo tem isso.

O Android permite capturar o que os outros apps tocam (`AudioPlaybackCapture`, Android 10+), com a mesma permissão da
captura de tela. O problema é levar esse som ao WebRTC: uma `PeerConnectionFactory` captura de um lugar só, e a da
chamada captura do microfone.

O app também não sabia receber esse som: baixava o áudio de toda transmissão, mesmo sem assistir, e não reconhecia a
tela publicada como `<userId>:screen` ([ADR 0031](0031-live-pelo-helper-rust.md)).

## Opções consideradas

1. **Misturar o som do aparelho no microfone.** É o que os exemplos do LiveKit fazem. Uma conexão só, mas mutar o
   microfone muta o filme, quem não assiste também ouve, e o tratamento de voz estraga a música. Descartada.
2. **SDK Android do LiveKit (`livekit-android`) só para o som.** Dependência nova, e o pacote traz classes do WebRTC
   que o `@livekit/react-native-webrtc` também traz (o build acusaria classe duplicada). Descartada.
3. **Enviar por WHIP.** O servidor marca todo áudio de WHIP como microfone, que a credencial da tela não pode
   publicar. Descartada.
4. **Segunda fábrica do WebRTC, alimentada pelo som do aparelho, publicando como `<userId>:screen`.** Usa a mesma
   biblioteca que já está no APK e o caminho que o backend e o desktop já conhecem. Escolhida.

## Decisão

- Módulo nativo local em `mobile/modules/screen-audio` (Kotlin, módulo do Expo), sem dependência nova. Cria a segunda
  fábrica no primeiro uso, sem abrir o microfone, e entrega a ela o som capturado em estéreo a 48 kHz, sem o
  tratamento de voz.
- A captura usa a permissão da transmissão em andamento (o Android só dá uma por pedido). O som da própria Salinha
  fica de fora, e as vozes da chamada o Android não deixa capturar: quem assiste não ouve a própria voz de volta.
- O JS abre uma segunda `Room` do `livekit-client` com a credencial de `POST /api/calls/:id/screen-token` e publica a
  faixa como `ScreenShareAudio`. A imagem continua na conexão da chamada.
- As conexões dessa sala nascem na segunda fábrica: a configuração dela leva uma marca, e o construtor global de
  `RTCPeerConnection` troca de fábrica só durante a criação (`screenPeerRouting.ts`). É síncrono, então nenhuma
  conexão da chamada nasce no meio da troca.
- O som liga depois da tela e acaba junto com ela. Qualquer falha deixa a transmissão seguir sem som, com um aviso.
- Ao assistir, imagem e som são assinados juntos e só de quem se assiste. O volume da pessoa e o fone valem também
  para o som da transmissão, e a mídia de `<userId>:screen` é tratada como da pessoa.

## Consequências

- Exige APK novo. Num APK antigo o módulo não existe e a transmissão segue sem som.
- Android 9 ou mais antigo transmite sem som. Apps que proíbem a captura (em geral os de filme com DRM) saem mudos, e
  o app não tem como saber: para o Android é silêncio.
- Parte do módulo fica no pacote `com.oney.WebRTCModule` e lê três campos por reflexão (com regra do R8), porque a
  biblioteca não expõe a fábrica nem a permissão de captura. A versão 150.2 renomeia o pacote: ao subir, o build
  quebra ali e o caminho precisa ser trocado.
- Uma transmissão com som usa mais uma conexão no LiveKit.
- A biblioteca inicia a captura da tela sem esperar o serviço em primeiro plano que o Android exige, e ignora o erro:
  da segunda transmissão em diante, a tela ficava "no ar" sem imagem. O módulo tenta de novo antes de pegar o som, o
  que recupera os dois.

## Verificação

No emulador (Android 17, API 37), com uma segunda pessoa recebendo no Chrome: som em estéreo no nível original, com a
tela inteira e com um app só. Mutar o microfone e baixar o volume do aparelho não mudam o que os outros ouvem. A
captura acaba ao parar, ao parar pelo Android e ao sair da chamada. Não verificado em aparelho físico.
