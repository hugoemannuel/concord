import { contrastRatio } from '../../../shared/lib/contrast'
import { mediaSrc } from '../../../shared/lib/mediaUrl'
import { mix } from '../../appearance/lib/colorMath'
import { gradientCss } from '../../appearance/lib/gradient'
import { isThemeImage } from '../../appearance/lib/themeImage'
import { fillStops, type ThemeInput } from '../../appearance/lib/themeInput'

// O fundo do servidor atrás das telas dele. As cores do texto são as do tema da pessoa, então um véu da cor do
// fundo dela cobre o quanto for preciso para o texto continuar legível. Puro.

export interface ServerBackdropLook {
  color: string
  gradient?: string
  image?: string
  /** Desfoque da imagem que o servidor escolheu. */
  blur?: number
  /** Quanto a cor do fundo da pessoa cobre a arte (0 a 1). */
  veil: number
}

const TEXT_TARGET = 4.5
const MIN_VEIL = 0.5
const STEP = 0.05

/** O menor véu com o texto passando AA por cima de todas as cores que a arte pode ter. */
export function veilFor(stops: readonly string[], background: string, text: string): number {
  for (let veil = MIN_VEIL; veil < 1; veil += STEP) {
    if (stops.every((stop) => contrastRatio(text, mix(stop, background, veil)) >= TEXT_TARGET)) return Math.round(veil * 100) / 100
  }
  return 1
}

export function serverBackdrop(input: ThemeInput, mine: { background: string; text: string }): ServerBackdropLook {
  const stops = fillStops(input, 'background')
  const gradient = input.gradients.background
  const base = { color: stops[0], gradient: (gradient && gradientCss({ ...gradient, stops })) ?? undefined }
  if (!isThemeImage(input.image)) return { ...base, veil: veilFor(stops, mine.background, mine.text) }
  // A imagem pode ter qualquer cor: vale o pior caso (preto e branco), já com o escurecer escolhido pelo servidor.
  const dimmed = ['#000000', '#ffffff'].map((c) => mix(c, mine.background, input.imageDim / 100))
  return { ...base, image: mediaSrc(input.image) ?? undefined, blur: input.imageBlur, veil: veilFor(dimmed, mine.background, mine.text) }
}
