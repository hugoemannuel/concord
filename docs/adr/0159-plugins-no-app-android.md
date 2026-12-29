# 0159. Usar plugins no app Android: o mesmo iframe isolado, dentro de uma página nossa na WebView

- Status: aceito
- Data: 2026-12-28
- Relacionado: [0021](0021-app-mobile-expo.md), [0056](0056-plugins-em-iframe-isolado.md),
  [0128](0128-plugins-com-pagina-hospedada-e-sdk.md) (o "app Android continua sem plugins" deixa de valer)

## Contexto

O plugin é código de quem a gente não conhece. No desktop e na web ele roda num iframe com sandbox e só fala com o app
por mensagens, com permissão, limite e conferência. No Android não há iframe: há a `react-native-webview`, que já está no
app. Ela tem duas diferenças que contam:

- **Todo quadro enxerga `window.ReactNativeWebView`.** O iframe do plugin consegue mandar texto direto para o app, sem
  passar por quem confere de onde a mensagem veio.
- **A página principal da WebView não tem sandbox.** E a moldura do servidor se recusa a abrir fora de um iframe.

## Opções consideradas

1. **Abrir o plugin como página principal da WebView.** Sem sandbox, sem a origem opaca, e sem saber se ele foi para outro
   site. Perde quase todo o isolamento do 0128.
2. **Abrir no navegador do celular.** Isolado do app, mas sem a ponte: o plugin não sabe o canal, não manda mensagem e não
   guarda nada.
3. **Uma página nossa na WebView, com o mesmo iframe do desktop dentro** (escolhida).

## Decisão

- **Página hospedeira** (`mobile/src/features/plugins/lib/bridge/hostPage.ts`). O app monta o HTML, com origem
  `http://localhost` (diferente da do servidor e já aceita no `frame-ancestors`). O iframe tem o mesmo `sandbox` e o mesmo
  `referrerpolicy` do desktop. Uma CSP na página só deixa rodar o nosso código, e o `frame-src` prende o iframe ao nosso
  servidor (plugin guardado na Salinha) ou a `https:` (plugin por URL). Ela faz o papel da janela do app: confere a janela
  e a origem de quem falou, entrega a porta uma vez só e repassa os pedidos.
- **Chave.** A página sorteia 192 bits com `crypto.getRandomValues` e os manda ao app antes de criar o iframe. O app só
  ouve o que começa com ela; o plugin, de outra origem, não a lê. O id da instância não serve para isso, porque o plugin o
  recebe.
- **Quem decide é o app.** Permissões, limites, conferência dos valores e a pergunta antes de cada envio são os mesmos
  arquivos do desktop (`lib/bridge/`), fora da WebView. O token nunca entra nela.
- **WebView fechada**: sem cookies, armazenamento, cache, arquivos do aparelho nem depuração. Toda navegação da página
  principal é negada. Link que o plugin abre vai para o navegador, e só se for `http` ou `https`.
- **Em tela cheia**, e não num painel: `tamanho` é aceito e não muda nada. Qual plugin está aberto fica na memória, não no
  endereço da tela, para nenhum link de fora abrir um plugin num canal que a pessoa não escolheu.
- **Ficam no computador**: criar, editar e testar plugin, e as versões. O time revisa pelo celular (ficha, permissões, código
  e denúncias), mas só vê a página do plugin funcionando no computador.

## Consequências

- O plugin que funciona no desktop funciona aqui sem mudar nada.
- Mudou a ponte ou o `sandbox` no desktop, mude no `mobile/` (os arquivos dizem de onde vieram).
- Um plugin por URL cujo site proíbe aparecer dentro de `http://localhost` não abre no Android.
- Um plugin pode encher o app de mensagens sem chave. Elas são descartadas antes de serem lidas, mas ainda custam; é o
  mesmo que ele já consegue no desktop com `postMessage`.
