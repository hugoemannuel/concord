# 0082. Copiar o texto da mensagem no app mobile com `expo-clipboard`

- Status: proposto
- Data: 2026-12-04

## Contexto

O menu da mensagem do desktop tem "Copiar texto" (`navigator.clipboard`). O app Android passou a ter o mesmo
menu (segurar o dedo na mensagem), mas o React Native não traz mais a área de transferência no núcleo: o
`Clipboard` saiu do `react-native` e virou módulo à parte.

## Opções consideradas

1. **Sem "Copiar texto" no app.** Some uma das ações mais usadas no celular. Descartada.
2. **`@react-native-clipboard/clipboard`.** Funciona, mas é módulo da comunidade com ciclo próprio de versões
   e config plugin à parte no Expo. Descartada.
3. **`expo-clipboard`.** Oficial do Expo SDK 58 (mesmo ciclo de versões das outras dependências do app),
   autolink sem config plugin e API mínima (`setStringAsync`). Escolhida.

## Decisão

- Dependência nova: `expo-clipboard` (versão do SDK, instalada com `npx expo install`).
- Só o menu da mensagem usa (`features/chat`); o texto copiado é o `content` cru, como no desktop.

## Consequências

- Módulo nativo novo: o Dev Client e o APK precisam de um build novo para ter o "Copiar texto".
- Sem permissão nova no Android (escrever na área de transferência não pede permissão).
