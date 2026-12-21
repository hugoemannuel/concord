# 0112. Guardar o estilo da cor e o ícone no próprio cargo, com a cor antiga como primeira cor

- Status: aceito
- Data: 2026-12-21

## Contexto

O cargo só tem uma cor lisa (`roles.color`). Queremos degradê (duas cores), holográfico (três
cores fixas) e um ícone (imagem ou emoji) ao lado do nome. Forças: apps antigos continuam em uso
e leem e gravam só `color`; o nome já tem um jeito de ser pintado (`StyledName`, com o estilo que
a pessoa escolheu ganhando da cor do cargo); a lista de membros e o chat são longos; o nome tem de
ser lido no tema claro e no escuro; a VPS é pequena.

## Opções consideradas

**Onde guardar as cores**

1. Lista de cores em JSON (`colors`), substituindo `color`. Flexível, mas obriga a manter as duas
   em sincronia e não há uso para uma quarta cor.
2. Objeto com primária, secundária e terciária, como na API do Discord. A terciária lá só aceita
   um valor fixo: é um estilo disfarçado de cor.
3. **`color` como primeira cor, mais `color_style` e `color_secondary`.** O app antigo não muda
   nada e o holográfico é só um nome de estilo.

**Como pintar**

1. Um componente novo para o nome do cargo. Seria o segundo jeito de pintar nome.
2. Mandar o degradê como se fosse o `name_style` da pessoa. Mistura as duas precedências e perde a
   fonte que ela escolheu.
3. **O `StyledName` recebe a pintura do cargo** e só a usa quando o estilo da pessoa não tem cor
   nem efeito: a mesma precedência da cor lisa herdada.

**Contraste**: calcular por tema no React (re-renderiza tudo ao trocar de tema) ou **calcular uma
vez por cargo as cores para fundo claro e para fundo escuro**, deixando o CSS escolher.

**Ícone**: no mesmo `PATCH` do cargo, em base64; ou **num recurso próprio** (`…/icon`), com o
upload que o app já usa.

## Decisão

As opções em negrito.

- **App antigo**: mandar `color` sem `color_style` volta o cargo para a cor lisa. É o que a pessoa
  vê e espera naquele app. Editar outros campos não mexe na cor.
- **Holográfico** é um preset (as três cores ficam no código do servidor e dos apps, conferidas por
  teste). O servidor grava a primeira em `color`.
- **Contraste**: cada cor do degradê é puxada para o texto do tema até dar 4,5:1 (a mesma conta do
  cartão de perfil), contando também o meio entre duas cores. A cor lisa continua como era.
- **Movimento**: só `background-position`, só no hover ou no foco, nunca com "reduzir movimento".
- **Ícone**: PNG, JPEG ou WEBP pelos bytes, até 256 KB, quadrado e com no máximo 256 px de lado. O
  app corta e reduz antes de enviar; o servidor só confere, porque não há biblioteca de WEBP no
  `go.mod` e reduzir gastaria CPU da VPS. O nome do arquivo é um UUID novo a cada troca: cache
  imutável, sem token, como o avatar.
- **Vale o ícone do cargo mais alto que tiver ícone**, que pode não ser o que dá a cor.
- Trocar, tirar e apagar o cargo apagam o arquivo na hora. Servidor apagado (pelo dono, pelo time
  ou com a conta) leva os cargos pelo cascade do banco, e a faxina de imagens apaga os arquivos.

## Consequências

- App antigo mostra a primeira cor e nenhum ícone.
- O ícone é público para quem tiver a URL (UUID aleatório), como avatar e ícone de servidor.
- O arquivo de um servidor apagado some na próxima faxina (de hora em hora, para arquivos com mais
  de um dia), não no mesmo instante.
- Emoji personalizado do servidor não vale como ícone: apagá-lo deixaria o cargo sem imagem. Dá
  para enviar a mesma imagem.
- No Android o nome usa a primeira cor: degradê em texto pede uma máscara por linha.

## Fontes

- Discord API, `RoleColors` (primária, secundária e terciária; a terciária só aceita o preset holográfico): https://discord-api-types.dev/api/next/discord-api-types-v10/interface/APIRoleColors
- WCAG 2.2, contraste mínimo (4,5:1): https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- MDN, `background-clip: text` (o texto transparente precisa continuar legível): https://developer.mozilla.org/en-US/docs/Web/CSS/background-clip
- MDN, `Cache-Control: immutable` (URL nova a cada versão do arquivo): https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
