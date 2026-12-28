// Nas configurações do servidor a pessoa troca de fundo olhando os controles: se
// cada fundo trouxesse os seus cantos, espaços e letra, a tela mudaria de forma a
// cada escolha (#940). Ali valem as cores do servidor com a forma do tema da
// pessoa; a forma do fundo aparece na prévia e no resto do app. Puro.

import type { ThemeInput, ThemeShape } from '../../appearance/lib/themeInput'

/** A forma dos temas prontos do app. */
const DEFAULT_SHAPE: ThemeShape = { radius: 100, density: 'normal', font: 'outfit' }

/** `mine`: o tema próprio que a pessoa usa; null = um dos prontos do app. */
export function withOwnShape(input: ThemeInput, mine: ThemeShape | null): ThemeInput {
  const { radius, density, font } = mine ?? DEFAULT_SHAPE
  return { ...input, radius, density, font }
}
