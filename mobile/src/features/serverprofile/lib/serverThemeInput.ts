// Cópia do desktop (frontend/src/renderer/src/features/serverprofile/lib/serverThemeInput.ts): mantenha os dois iguais.
// O fundo do servidor no gerador de tema do app (features/appearance): um ponto
// de partida pronto, as cores feitas à mão e/ou uma imagem. Puro.

import { PRESET_SEEDS } from '../../appearance/lib/presetSeeds'
import { STARTERS } from '../../appearance/lib/starters'
import { IMAGE_BLUR_MAX, type ThemeInput } from '../../appearance/lib/themeInput'
import type { ServerTheme } from '../api/serverProfile'
import { customColors, hasCustomColors, withCustomColors } from './customLook'

/** A imagem com o escurecimento, o desfoque e a posição escolhidos. */
function withImage(input: ThemeInput, { image, dim, custom = {} }: ServerTheme): ThemeInput {
  const { blur = 0, position } = custom
  return { ...input, image, imageDim: dim, imageBlur: Math.min(IMAGE_BLUR_MAX, Math.max(0, blur)), imagePosition: position }
}

/** O tema a mostrar enquanto a pessoa está no servidor; null = o dela. */
export function serverThemeInput(theme: ServerTheme | undefined): ThemeInput | null {
  if (!theme) return null
  const starter = STARTERS.find((s) => s.id === theme.starter)?.input
  const colors = customColors(theme.custom)
  if (!starter && !theme.image && !hasCustomColors(colors)) return null
  const input = withCustomColors(starter ?? PRESET_SEEDS['escuro'], colors)
  return theme.image ? withImage(input, theme) : input
}
