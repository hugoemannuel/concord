import type { ThemeArtLook, ThemeExtras, ThemePanelFill } from '../../../shared/theme/savedTheme'
import { withAlpha } from './colorMath'
import { gradientCss, type FillSpec } from './gradient'
import type { Palette } from './palette'
import { GLOW_PEAK } from './paletteSurfaces'
import { isThemeImage } from './themeImage'
import { DEFAULT_BACKDROP, type ThemeInput } from './themeInput'

// Do tema próprio ao que o app desenha além das cores: a forma, os degradês e a arte atrás das conversas e das
// listas (o que o themeCss do desktop faz com variáveis de CSS). As cores saem do gerador de paleta, que já
// garantiu a leitura por cima de tudo isto. Puro.

const css = (fill: FillSpec): string | undefined => gradientCss(fill) ?? undefined
const panel = (fill: FillSpec): ThemePanelFill => ({ color: fill.stops[0], gradient: css(fill) })

function imageOf(input: ThemeInput, veil: Palette['imageVeil']): ThemeArtLook['image'] {
  if (!veil || !isThemeImage(input.image)) return undefined
  return { path: input.image, blur: input.imageBlur, veil: withAlpha(veil.color, veil.alpha) }
}

const EFFECT_FIELDS = Object.keys(DEFAULT_BACKDROP).filter((key) => key.startsWith('effect')) as (keyof ThemeInput)[]

function effectOf(input: ThemeInput): ThemeArtLook['effect'] {
  if (input.effect === 'none') return undefined
  return Object.fromEntries(EFFECT_FIELDS.map((key) => [key, input[key] as string | number]))
}

/** O que fica atrás dos painéis; sem vidro, brilho, efeito nem imagem eles são opacos e não há arte. */
function artOf(input: ThemeInput, { fills, hero, imageVeil }: Palette): ThemeArtLook | undefined {
  if (!fills.window) return undefined
  return {
    ...panel(fills.window),
    image: imageOf(input, imageVeil),
    glow: hero ? { colors: hero, opacity: (GLOW_PEAK * input.glowStrength) / 100 } : undefined,
    effect: effectOf(input)
  }
}

export function themeExtrasOf(input: ThemeInput, palette: Palette): ThemeExtras {
  const { fills } = palette
  return {
    shape: { radius: input.radius, density: input.density, font: input.font },
    chat: panel(fills.primary),
    side: panel(fills.secondary),
    surface: css(fills.surface),
    brand: css(fills.brand),
    art: artOf(input, palette)
  }
}
