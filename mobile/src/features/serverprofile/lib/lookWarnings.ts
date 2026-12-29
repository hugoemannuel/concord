// Cópia do desktop (frontend/src/renderer/src/features/serverprofile/lib/lookWarnings.ts): mantenha os dois iguais.
// O aviso de leitura do fundo feito à mão: diz o que a pessoa vai notar quando o
// gerador de tema precisa mudar uma cor dela para o texto continuar legível, ou
// quando a borda some. Só fala do que ela mesma escolheu. Puro.

import { contrastRatio, parseColor } from '../../../shared/lib/contrast'
import { buildPalette, type Palette } from '../../appearance/lib/palette'
import type { ServerTheme } from '../api/serverProfile'
import { customColors, type CustomColors } from './customLook'
import { serverThemeInput } from './serverThemeInput'

/** Diferença por canal (0–255) a partir da qual se nota que a cor não é a escolhida. */
const NOTICEABLE = 16
/** Abaixo disto a borda some no fundo. */
const FAINT_BORDER = 1.2

function noticeable(chosen: string, used: string): boolean {
  const [a, b] = [parseColor(chosen), parseColor(used)]
  if (!a || !b) return false
  return Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b)) >= NOTICEABLE
}

/** As cores do fundo como o app vai mostrar (opacas, mesmo com imagem atrás). */
const usedBackground = ({ opaque, fills }: Palette): string[] => (opaque?.primary ?? fills.primary).stops

function backgroundWarning(colors: string[], palette: Palette): string | null {
  const used = usedBackground(palette)
  if (!colors.some((c, i) => noticeable(c, used[i]))) return null
  const tone = palette.scheme === 'dark' ? 'mais escuro' : 'mais claro'
  return `Com esse fundo o texto ficaria difícil de ler. O app usa um tom ${tone} dele.`
}

function textWarning(text: string, palette: Palette): string | null {
  if (!text || !noticeable(text, palette.tokens['text-normal'])) return null
  return 'O texto nessa cor ficaria difícil de ler nesse fundo. O app ajusta o tom sozinho.'
}

function borderWarning(border: string, palette: Palette): string | null {
  if (!border || !usedBackground(palette).every((bg) => contrastRatio(border, bg) < FAINT_BORDER)) return null
  return 'A borda quase não aparece nesse fundo. Para destacar, escolha uma cor mais diferente.'
}

const warningsOf = ({ colors, border, text }: CustomColors, palette: Palette): Array<string | null> => [
  backgroundWarning(colors, palette),
  textWarning(text, palette),
  borderWarning(border, palette)
]

export function lookWarnings(theme: ServerTheme): string[] {
  const input = serverThemeInput(theme)
  if (!input) return []
  return warningsOf(customColors(theme.custom), buildPalette(input)).filter((w) => w !== null)
}
