// Um fundo de servidor muda só o visual (cores, imagem e degradê): se trouxesse
// os próprios cantos, espaços e fonte, alteraria o formato dos botões e da
// interface (#940, #1007). Sempre valem as cores do servidor com a forma do tema
// da pessoa (ou a forma padrão, nos temas prontos do app). Puro.

import type { ThemeInput, ThemeShape } from '../../appearance/lib/themeInput'

/** A forma dos temas prontos do app. */
const DEFAULT_SHAPE: ThemeShape = { radius: 100, density: 'normal', font: 'outfit' }

/** `mine`: o tema próprio que a pessoa usa; null = um dos prontos do app. */
export function withOwnShape(input: ThemeInput, mine: ThemeShape | null): ThemeInput {
  const { radius, density, font } = mine ?? DEFAULT_SHAPE
  return { ...input, radius, density, font }
}
