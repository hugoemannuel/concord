# 0148. Guardar o fundo do servidor feito à mão num campo opcional, que o app antigo não apaga

- Status: aceito
- Data: 2026-12-27
- Complementa: [0050](0050-customizacao-do-servidor.md), [0099](0099-cor-livre-e-degrade-no-banner-do-servidor.md)

## Contexto

A issue #943 (proposta da comunidade) pede, além dos fundos prontos, cor do fundo (lisa ou degradê), da borda e do texto
por seletor ou HEX, controles da imagem (opacidade, desfoque, posição), um aviso de contraste e um botão de restaurar.

Hoje o fundo é `{starter, image, dim}`, e quem salva manda o objeto inteiro. Forças:

- o dado vira CSS no app de todo mundo que está no servidor: nada de texto livre;
- apps antigos, o Android e a IA (MCP) continuam salvando `{starter, image, dim}` sem conhecer os campos novos, e não podem
  apagar o que outra pessoa fez à mão. É o problema que a AIP-134 descreve no `PUT` com campo novo;
- o app já tem um gerador de tema que ajusta as cores até o texto passar no contraste mínimo (AA, 4,5:1).

## Opções consideradas

1. **Uma coluna por ajuste** (`theme_colors`, `theme_border`...), como o banner fez. São seis colunas para um dado que é
   sempre lido e gravado junto.
2. **Um objeto opcional numa coluna JSONB (escolhida)**, como `traits` e `games`, com a validação no Go e um `CHECK` de que é
   objeto.
3. **Guardar um tema completo do editor da Aparência** (o `ThemeInput`). Muito mais do que a issue pede (cantos, letra,
   efeito animado) e prenderia o banco ao formato interno do gerador.

## Decisão

Opção 2. `theme.custom = {colors, angle, border, text, blur, position}` (migration 000312, `serverprofile/theme_custom.go`):

- só `#rrggbb`, ângulo 0–359, desfoque 0–20 e posição de uma lista fechada; o CSS sai do app (`appearance/lib/imagePosition.ts`
  e o gerador de tema), que ainda ignora cor que não seja `#rrggbb`;
- **ausente (ou nulo) mantém o que havia; `{}` volta ao padrão.** Fugimos do JSON Merge Patch (RFC 7396), em que nulo apaga,
  porque um cliente antigo que serializa nulo apagaria sem querer;
- sem nada feito à mão o campo não sai na resposta: igual à de antes.

No app, `serverThemeInput` põe as cores por cima do fundo pronto: barra lateral, cartões e textos acompanham a cor do fundo,
e o destaque, os cantos e a letra continuam os do pronto. O brilho e o vidro do pronto saem quando a cor do fundo é própria.

- **Escolher um fundo pronto tira as cores feitas à mão** (como no banner); senão o clique não mudaria nada. A IA faz o mesmo.
- **Opacidade é o `dim` ao contrário**, sem campo novo. Vai até 65%, porque o gerador sempre escurece pelo menos 35%.
- **O aviso só fala do que a pessoa escolheu e só quando a diferença dá para notar.** Ele não bloqueia o salvar: o gerador já
  garante a leitura.
- **A forma do fundo (cantos, espaços, letra) não vale nas configurações do servidor** (#940): ali fica a forma do tema da
  pessoa, e a do fundo aparece na prévia, que passa a mostrar o rascunho.

## Consequências

- App antigo mostra o fundo pronto escolhido (ou nenhum, se só há cores à mão). Se alguém trocar o pronto por ele, as cores
  feitas à mão continuam valendo para quem tem o app novo.
- O Android mostra as cores e o desfoque, sem editor por enquanto; escolher um pronto lá tira as cores, como no computador.
- Cor de fundo de tom médio aparece mais escura ou mais clara do que a escolhida: é a regra do gerador, e o aviso diz.
- Voltar o backend mantém a coluna; o antigo a ignora e não a apaga.

## Fontes

- AIP-134, por que atualização não deve trocar o recurso inteiro: https://google.aip.dev/134
- RFC 7396, JSON Merge Patch: https://www.rfc-editor.org/rfc/rfc7396
- WCAG 2.2, contraste mínimo: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
