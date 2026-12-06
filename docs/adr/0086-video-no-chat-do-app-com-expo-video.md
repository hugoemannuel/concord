# 0086. Tocar vídeo dentro do chat do app com `expo-video`

- Status: proposto
- Data: 2026-12-06

## Contexto

No app Android, o vídeo anexado numa mensagem era só um cartão com o nome do arquivo. Tocar nele abria a URL
fora do app (ADR 0026 deixou o player para depois), o que no Android costuma baixar o arquivo ou não fazer
nada. O desktop toca o vídeo na própria conversa. Pedido do dono no teste do APK.

## Opções consideradas

1. **Abrir no player do aparelho (como estava).** Depende de qual app o aparelho tem para a URL; na prática
   não tocava. Descartada.
2. **`<video>` dentro de um WebView (`react-native-webview` já está no app, ADR 0083).** Sem dependência nova,
   mas um WebView por vídeo pesa na lista, a tela cheia e os controles ficam fora do padrão do Android e o
   áudio briga com a chamada. Descartada.
3. **`expo-video`** (oficial do Expo SDK 58, sucessor do `expo-av`, ExoPlayer por baixo). Controles e tela
   cheia nativos, streaming com Range (o backend já responde com `http.ServeContent`). Escolhida.

## Decisão

- Dependência nova: `expo-video` (~58.0.14), sem plugin de configuração (sem PiP nem tocar em segundo plano).
- O vídeo só é buscado ao tocar no botão: a caixa aparece no tamanho final (mesma regra das imagens) com o
  botão de tocar; ao tocar, o player é criado com a URL de mídia com token e começa a tocar ali mesmo.
- Erro de carregamento tenta uma vez com token novo, como as imagens (`useMediaSrc`); na segunda falha,
  mostra "Não foi possível carregar o vídeo.".

## Consequências

- Exige APK novo (módulo nativo).
- O texto "Não foi possível carregar o vídeo." é texto de interface: precisa de aprovação humana.
