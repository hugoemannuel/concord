# 0133. Retrospectiva no app Android com as telas do desktop num WebView

- Status: proposto
- Data: 2026-12-24

## Contexto

A Retrospectiva do ano (ADR 0125) abre em 28/12/2026 e fecha em 15/01/2027. O app Android não a tem. São dez
telas em CSS, com unidades de container, `clip-path` e animações, mais um cartão desenhado em canvas: umas 3.400
linhas no desktop. O visual é a razão de ser dela, e a janela é curta.

## Opções consideradas

1. **Refazer as telas em React Native (Skia e Reanimated).** Nativo, mas são dez cenas para portar e manter em
   dobro, para 19 dias de uso. Descartada.
2. **Abrir a página do app web num WebView.** Sem nada no APK, mas depende de uma rota pública nova, da sessão da
   pessoa dentro da página e da rede na hora. Descartada.
3. **Empacotar as mesmas telas numa página só, dentro do app**, como as cenas de nível (ADR 0083). Escolhida.

## Decisão

- `scripts/build-retrospectiva.mjs` empacota (Vite do frontend) `Historia` e o cartão em
  `mobile/src/features/retrospectiva/lib/retroHtml.generated.ts` (~1,1 MB, com fontes e artes dos títulos). A arte
  grande dos badges fica em `retroBadges.generated.ts`: só a do mais raro vai para a página.
- O app busca os números com a sessão dele e os escreve em `window.__RETRO__`. **O token nunca entra na página.**
- O build troca três módulos: salvar, copiar e compartilhar viram pedidos ao app; a arte do badge e o emoji de
  servidor chegam prontos.
- Loja, janela, anúncio e entrada no perfil são nativos e seguem as regras do desktop.
- **Dependência nova: `expo-sharing`** (do SDK do Expo). O `Share` do React Native não manda arquivo no Android, e o
  `expo-intent-launcher` não passa uma imagem como anexo. Salvar usa o seletor de pasta do `expo-file-system`, sem
  pedir permissão de galeria.

## Consequências

- Mudou uma tela no desktop: rode o script de novo e gere outro APK. Os arquivos gerados (~3,3 MB) ficam no
  repositório; depois de 15/01 podem sair junto com a feature, ou ficar para 2027.
- Precisa de APK novo: o módulo de compartilhar é nativo.
