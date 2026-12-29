# 0157. Links abrem dentro do app

- Status: aceito
- Data: 2026-12-28
- Complementa: [0084](0084-atualizacao-do-app-android.md)

## Contexto

O dono relatou que tocar num link mandado na conversa, até o de um servidor da Salinha, abria o navegador do aparelho,
no celular e no computador. No computador só convite, visitante, bot, plugin e votação do nome abriam no app. No
celular, só bot, visitante e votação do nome: nem o convite.

## Opções consideradas

Links das telas da Salinha:

1. **Um tratamento por tela**, como já havia para convite, bot e plugin. Cada tela nova esquecia o seu.
2. **Uma lista única das telas que um link pode abrir (escolhida).** O endereço precisa ser nosso e o caminho estar na
   lista; o destino é montado de novo, nunca o texto recebido.

Links de outros sites, no celular:

1. **Continuar no navegador de fora.** Tira a pessoa da conversa: é o que incomodava.
2. **WebView do app** (`react-native-webview`, já instalado). A pessoa não estaria logada em site nenhum, e a página
   rodaria dentro do nosso processo, sem as proteções do navegador contra golpe.
3. **Aba do navegador por cima do app** (`expo-web-browser`, Custom Tabs) **(escolhida).** Usa o navegador da pessoa, com
   as contas dela, mostra o endereço de verdade, e o voltar cai na conversa.

Links de outros sites, no computador: continuam no navegador padrão. Uma janela nossa perderia as contas, as senhas
salvas e a proteção contra golpe, e o navegador já está aberto ao lado.

## Decisão

- Computador: `features/links/lib/appRouteLink.ts` (a lista) e `useAppLinkClicks`. Ctrl, Shift e o botão do meio
  continuam abrindo no navegador.
- Celular: `features/links/lib/screenLink.ts` (a lista), lido por `incomingLink`, que já cuidava dos links que vêm de
  fora. `openLink` é o único caminho de um link tocado; o que não é nosso vai para `shared/lib/openWeb.ts`.
- Link de um servidor de que a pessoa não participa mostra um aviso e não sai da tela.
- Dependência nova no celular: `expo-web-browser` (oficial do Expo). É módulo nativo: precisa de APK novo.

## Consequências

- Tela nova que tenha endereço no app web entra nas duas listas.
- Aparelho sem navegador que abra por cima do app: o link abre fora, como antes.
