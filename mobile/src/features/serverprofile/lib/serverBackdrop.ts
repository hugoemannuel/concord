import { contrastRatio } from '../../../shared/lib/contrast'
import { mediaSrc } from '../../../shared/lib/mediaUrl'
import { ensureContrast, mix } from '../../appearance/lib/colorMath'
import { gradientCss } from '../../appearance/lib/gradient'
import { schemeOf } from '../../appearance/lib/palette'
import { MIN_IMAGE_DIM } from '../../appearance/lib/paletteSurfaces'
import { isThemeImage } from '../../appearance/lib/themeImage'
import { fillStops, type ThemeInput } from '../../appearance/lib/themeInput'
import type { ServerTheme } from '../api/serverProfile'
import { customColors } from './customLook'
import { serverThemeInput } from './serverThemeInput'

// O fundo do servidor atrás das telas dele. As cores do app são as do tema da pessoa, então um véu da cor do
// fundo dela cobre o quanto for preciso para o texto continuar legível. Puro.

export interface ServerBackdropLook {
  color: string
  gradient?: string
  image?: string
  /** Desfoque da imagem que o servidor escolheu. */
  blur?: number
  /** Onde a imagem se apoia (ids de appearance/lib/imagePosition); ausente = no centro. */
  position?: string
  /** Quanto a cor do fundo da pessoa cobre a arte (0 a 1). */
  veil: number
  /** A cor da borda e a do texto que o servidor escolheu; ausentes = as do tema da pessoa. */
  border?: string
  text?: string
}

/** As cores do tema da pessoa que contam para a leitura. */
export interface MyColors {
  background: string
  /** O texto mais apagado, o primeiro a sumir num fundo colorido. */
  text: string
  /** O texto dos canais e das mensagens. */
  body: string
}

const TEXT_TARGET = 4.5
/** Folga para o arredondamento da cor não derrubar o contraste. */
const INK_TARGET = 4.6
const MIN_VEIL = 0.5
/** Atrás da imagem o desktop deixa os painéis em 60% (paletteSurfaces.ts, bg-primary). */
const PANEL_OVER_IMAGE = 0.6
const STEP = 0.05
/** A imagem pode ter qualquer cor: vale o pior caso. */
const ANY_COLOR = ['#000000', '#ffffff']

const round2 = (n: number): number => Math.round(n * 100) / 100

/** O menor véu com o texto passando AA por cima de todas as cores que a arte pode ter. */
export function veilFor(stops: readonly string[], background: string, text: string, min = MIN_VEIL): number {
  for (let veil = min; veil < 1; veil += STEP) {
    if (stops.every((stop) => contrastRatio(text, mix(stop, background, veil)) >= TEXT_TARGET)) return round2(veil)
  }
  return 1
}

/** O véu da imagem: o escurecimento do servidor (com o mínimo do desktop) e o painel por cima; mais, se a leitura pedir. */
function imageVeil(dim: number, mine: MyColors): number {
  const dimmed = Math.max(MIN_IMAGE_DIM, dim) / 100
  return veilFor(ANY_COLOR, mine.background, mine.body, round2(1 - (1 - dimmed) * (1 - PANEL_OVER_IMAGE)))
}

function artOf(input: ThemeInput, mine: MyColors): ServerBackdropLook {
  const stops = fillStops(input, 'background')
  const gradient = input.gradients.background
  const base = { color: stops[0], gradient: (gradient && gradientCss({ ...gradient, stops })) ?? undefined }
  if (!isThemeImage(input.image)) return { ...base, veil: veilFor(stops, mine.background, mine.text) }
  return { ...base, image: mediaSrc(input.image) ?? undefined, blur: input.imageBlur, position: input.imagePosition || undefined, veil: imageVeil(input.imageDim, mine) }
}

/** A cor do texto do servidor, puxada até passar AA sobre tudo que pode ficar atrás dela. */
function inkOver(text: string, input: ThemeInput, veil: number, background: string): string {
  const behind = isThemeImage(input.image) ? ANY_COLOR : fillStops(input, 'background')
  const extreme = schemeOf(background) === 'dark' ? '#ffffff' : '#000000'
  return ensureContrast(text, behind.map((c) => mix(c, background, veil)), INK_TARGET, extreme)
}

/** O fundo do servidor para quem usa essas cores; null = o servidor não escolheu nada. */
export function serverBackdrop(theme: ServerTheme | undefined, mine: MyColors): ServerBackdropLook | null {
  const input = serverThemeInput(theme)
  if (!input) return null
  const art = artOf(input, mine)
  const { border, text } = customColors(theme?.custom)
  return { ...art, border: border || undefined, text: text ? inkOver(text, input, art.veil, mine.background) : undefined }
}
