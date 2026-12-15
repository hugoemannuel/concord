# 0099. Guardar a cor livre e o degradê do banner do servidor como lista de cores e ângulo, com um degradê da paleta de reserva

- Status: aceito
- Data: 2026-12-14

## Contexto

A issue #787 (proposta da comunidade) pede, no banner do perfil do servidor, um seletor
de cor completo (área de saturação e brilho, matiz, HEX, conta-gotas) e degradês próprios.
Hoje o banner é um id da paleta (`banner_preset`) ou uma imagem (`banner_image`), e o
app não tem seletor de cor próprio: só o `<input type="color">` nativo (`ColorSwatch`).

Forças: o dado vira CSS em todo cartão do servidor, então não pode vir texto livre do
cliente; desktop e web antigos continuam em uso e só conhecem os ids da paleta; o app
Android não mostra o cartão do servidor; nada de dependência nova.

## Opções consideradas

1. **CSS do degradê como texto** (`linear-gradient(...)`): flexível, mas exige parser no
   servidor para não virar injeção de CSS, e versões antigas não entendem.
2. **Lista de cores HEX + ângulo** (`colors: ["#rrggbb", ...]`, 1 a 4; `angle` 0–359),
   validados com regex e limites no servidor; o app monta o CSS. É o formato que o gerador
   de tema já usa (`appearance/lib/gradient.ts`: paradas + ângulo).
3. **Tabela própria de "preenchimentos"** reaproveitável por faixa, fundo e perfil:
   mais geral do que a issue pede (YAGNI).

Seletor: (a) o `<input type="color">` nativo (sem degradê, cara diferente por sistema e
sem conta-gotas no Android/web); (b) biblioteca (`react-colorful`, dependência nova);
(c) componente próprio em `shared/ui`, no padrão "2D slider" do React Aria (área com
`role="slider"`, `aria-roledescription`, setas nos dois eixos) e matiz num `<input type="range">`.

## Decisão

Opção 2, só no banner: duas colunas novas em `server_profiles` (`banner_colors TEXT[]`,
`banner_angle SMALLINT`, com `CHECK`), campos opcionais `colors`/`angle` no JSON do banner
(omitidos quando não há cor livre, então a resposta fica igual à de hoje). Ordem: imagem >
cores > degradê da paleta. Uma cor = cor sólida; 2 a 4 = degradê linear no ângulo.

Compatibilidade: ao gravar cores, o servidor põe em `banner_preset` o degradê da paleta
mais próximo da primeira cor. Versão antiga do app mostra esse degradê (a "cor de
reserva"); a nova mostra as cores. Quem escolhe um degradê da paleta numa versão antiga
manda o banner sem `colors` e a cor livre sai.

Seletor: opção (c), `shared/ui/colorPicker/`, com a conta de HSV em `shared/lib/hsv.ts`
e o conta-gotas pela API `EyeDropper` (o botão só aparece onde ela existe).

## Consequências

- Faixa e fundo continuam só com a paleta (o servidor recusa `colors` na faixa); usar o
  mesmo editor lá é só ligar o campo e criar as colunas.
- O banner do perfil da pessoa (`BannerColorField`) pode trocar o `ColorSwatch` pelo
  `ColorPicker` num próximo passo.
- Voltar o backend para uma versão anterior deixa as colunas no banco (migration
  aditiva); o backend antigo ignora as cores e mostra o degradê de reserva. Mas ele
  também não as apaga: um degradê da paleta escolhido durante a volta fica por baixo
  das cores antigas quando o backend novo voltar ao ar (risco aceito; corrigir é um
  `UPDATE` em `banner_colors`).
- Com imagem no banner, as cores ficam guardadas por baixo (como o degradê da paleta)
  e o editor de cor fica fechado; remover a imagem traz a cor de volta.

## Fontes

- React Aria, `useColorArea` (área 2D acessível): https://react-spectrum.adobe.com/react-aria/useColorArea.html
- Spectrum Web Components, color area: https://opensource.adobe.com/spectrum-web-components/components/color-area/
- EyeDropper API (Chrome for Developers): https://developer.chrome.com/docs/capabilities/web-apis/eyedropper
- MDN, EyeDropper: https://developer.mozilla.org/docs/Web/API/EyeDropper
