# 0094. Telas de conta com o visual fixo da landing e a fonte Caveat no app

- Status: aceito
- Data: 2026-12-13

## Contexto

Entrar, criar conta, senha esquecida/nova e confirmação de e-mail usavam o cartão
cinza genérico do tema do app, sem nada da identidade da landing (o quarto à noite,
a luminária, os bilhetes escritos à mão). Antes de entrar não há tema escolhido, e o
protótipo aprovado (artefato "porta da Salinha", 2026-12-13) pede o mesmo visual no
desktop/web e no app Android. O bilhete usa a letra de mão da landing (Caveat).

## Opções consideradas

1. **Escopo `.auth-night` que redefine os tokens semânticos** (desktop) e uma paleta
   `night` nos tokens do app. Os componentes compartilhados (`Button`, `Input`, `focus-ring`)
   saem certos sem cópia; a noite não vaza para o resto do app.
2. **Um tema novo na lista de temas.** Mudaria o app inteiro e apareceria no seletor de
   temas, que não é o que se quer: a noite é só a porta de entrada.
3. **Componentes próprios com cores fixas em cada classe.** Duplica botão e campo e
   esbarra na catraca de design (`[#hex]` em classe).

Para a fonte no app: (a) arquivo `.ttf` em `assets/fonts` carregado com `expo-font` (já
no projeto); (b) pacote `@expo-google-fonts/caveat` (dependência nova só para um arquivo);
(c) sem fonte de mão, letra do sistema (perde a identidade).

## Decisão

Opção 1 e fonte (a):

- Desktop: `assets/authNight.css` define `.auth-night` (tokens, cena, botão "aceso" `btn-lamp`,
  folha de baixo abaixo de 640 px). `Button` ganha a variante `lamp`. A arte (luminária,
  moldura, envelope, logo em cores) fica em `shared/ui/icons/authArt.tsx`. A Caveat do
  desktop já vinha do `@fontsource/caveat` (nomes estilizados): nenhuma dependência nova.
- App: `night` e `HAND_FONT` em `shared/theme/tokens.ts`; a cena é desenhada no Skia (já
  usado). `assets/fonts/Caveat.ttf` (Google Fonts, licença OFL ao lado) carregada em
  `app/(auth)/_layout.tsx`; até carregar, o bilhete sai na letra do sistema.
- Sem "confirmar senha" no cadastro nem na senha nova: o olho mostra a senha.
- O cadastro cria a conta e só entra quando a pessoa toca em "Abrir a Salinha" (a tela
  "Luz acesa" sumiria na hora, porque entrar troca a rota).

## Consequências

- A noite é um visual de marca fixo: mudar a paleta da landing pede mudar os dois lugares
  (`authNight.css` e `tokens.night`), que apontam um para o outro nos comentários.
- `Screen` do app ficou sem uso e saiu.
- O app ganha ~390 KB com a fonte.
