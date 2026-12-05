# 0083. Cenas de marco de nível no app mobile com `react-native-webview`

- Status: proposto
- Data: 2026-12-04

## Contexto

No desktop, quem chega num marco (10, 20 … 100) ou num nível especial (13, 22, 24...) vê uma cena em tela
cheia num `<canvas>`: moedas, vinhas, água, cristais, fogo, buraco negro, a sequência lendária, o
arco-íris do 24... São ~31 mil linhas em `frontend/src/renderer/src/features/levels/lib` que usam canvas
fora da tela, `getImageData`, `createPattern`, `shadowBlur`, gradientes e vários modos de composição
(`lighter`, `source-atop`, `destination-out`, `multiply`, `difference`). O app Android não tinha nada
disso, e a experiência de subir de nível precisa ser a mesma.

## Opções consideradas

1. **Reescrever as cenas com o Skia (`@shopify/react-native-skia`, já no app).** Visual nativo, mas são
   31 mil linhas de desenho para portar e manter em dobro; parte da API (ImageData, padrões de canvas
   fora da tela) não tem equivalente direto. Cada cena nova no desktop viraria duas. Descartada.
2. **Animação simplificada só no app (Reanimated).** Barata, mas não é a mesma cena: o pedido é fidelidade
   ao desktop. Descartada.
3. **`react-native-webview` rodando o mesmo código do desktop.** O Chrome do Android tem o mesmo canvas
   2D do Electron. `scripts/build-level-scene.mjs` empacota (esbuild do frontend) as cenas, o título e a
   coroa numa página HTML única, gerada em `mobile/src/features/levels/lib/levelSceneHtml.generated.ts`.
   O app abre um WebView transparente, sem toque, por cima de tudo quando o meu nível sobe e fecha quando
   a página avisa o fim. Módulo da comunidade, mas é o WebView recomendado pelo Expo (está no SDK 58,
   `npx expo install`), sem config plugin. Escolhida.

## Decisão

Opção 3. A página recebe `{ level, previous }` antes de carregar e usa `screenSceneFor` do desktop para
decidir se há cena; sem cena, avisa o fim na hora. Com "reduzir movimento" do sistema, o app não abre a cena.

## Consequências

- Uma cena nova ou alterada no desktop chega ao app rodando `node scripts/build-level-scene.mjs` e
  gerando o app de novo. O arquivo gerado (~550 KB) fica no repositório.
- +1 dependência nativa (`react-native-webview`): precisa de build nativo novo (dev client e APK).
- O WebView só existe durante a cena (alguns segundos); fora dela não custa memória.
