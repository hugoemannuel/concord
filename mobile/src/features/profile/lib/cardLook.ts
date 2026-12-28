import { colors, isLightTheme } from '../../../shared/theme/tokens'
import { cardBorder, type CardBorder } from './cardBorder'
import { effectDef } from './effectCatalog'
import { fxLook, type FxLook } from './effectLook'
import { canvasScene } from './effects'
import type { EffectParams } from './effects/types'
import { DARK_INK, LIGHT_INK, pickInk, type Ink } from './profileInk'
import { PRIDE_PALETTE } from './profilePride'
import { resolveProfileTheme, type ProfileTheme } from './profileTheme'
import { effectParams } from './profileThemeExtras'

export interface CardBackground {
  kind: 'solid' | 'gradient' | 'pride'
  /** Sólido: a cor (vazio = fundo do app); degradê: as duas; pride: as seis faixas escurecidas. */
  colors: string[]
  angle: number
}

/** Um efeito pronto para desenhar. */
export interface EffectFx {
  id: string
  params: EffectParams
  look: FxLook
}

/**
 * Como o cartão aparece com o tema. Os campos planos (`borderWidth`, `backgroundColor`...) são os estilos do
 * React Native e servem de fallback (degradê vira a primeira cor); `background`, `border` e `effect` dizem
 * o desenho de verdade, que o Skia faz (CardFrame e EffectCanvas).
 */
export interface CardLook {
  borderWidth: number
  borderColor: string
  /** Fundo do corpo do cartão; também o recorte do avatar. */
  backgroundColor: string
  ink: Ink
  textColor: string
  mutedColor: string
  background: CardBackground
  border: CardBorder
  /** Id da textura por cima do fundo ('none' = sem). */
  texture: string
  /** Efeito animado do tema, ou null (sem efeito, desconhecido ou "none"). */
  effect: EffectFx | null
}

function backgroundOf(theme: ProfileTheme): CardBackground {
  const kind = theme.background === 'gradient' || theme.background === 'pride' ? theme.background : 'solid'
  return { kind, colors: backgroundPalette(theme), angle: theme.background_angle }
}

/** O efeito a desenhar (também o do fundo do app); null = nenhum. */
export function effectFx(theme: ProfileTheme): EffectFx | null {
  const def = effectDef(theme.effect)
  if (def.id === 'none' || !canvasScene(def.id)) return null
  const params = effectParams(theme, def.color ?? '#ffffff')
  return { id: def.id, params, look: fxLook(def, theme, params.color) }
}

/** Degradê, arco-íris, textura e borda que gira precisam do quadro do Skia; o resto segue nos estilos do React Native. */
export function needsFrame(look: CardLook): boolean {
  return (
    look.background.kind === 'gradient' ||
    look.background.kind === 'pride' ||
    look.texture !== 'none' ||
    look.border.kind === 'gradient' ||
    look.border.ring !== null
  )
}

/** Cores reais do fundo (no pride, as faixas escurecidas): o texto precisa vencer todas. */
function backgroundPalette(theme: ProfileTheme): string[] {
  return theme.background === 'pride' ? PRIDE_PALETTE : theme.background_colors
}

function inkOf(palette: string[]): Pick<CardLook, 'ink' | 'textColor' | 'mutedColor'> {
  if (palette.length === 0) return { ink: isLightTheme ? 'dark' : 'light', textColor: colors.textStrong, mutedColor: colors.textMuted }
  return pickInk(palette) === 'dark'
    ? { ink: 'dark', textColor: DARK_INK, mutedColor: 'rgba(30, 31, 34, 0.7)' }
    : { ink: 'light', textColor: LIGHT_INK, mutedColor: 'rgba(255, 255, 255, 0.7)' }
}

export function cardLook(raw: Partial<ProfileTheme> | null | undefined): CardLook {
  const theme = resolveProfileTheme(raw)
  const palette = backgroundPalette(theme)
  const border = cardBorder(theme)
  return {
    borderWidth: border.width,
    borderColor: border.colors[0] ?? 'transparent',
    backgroundColor: palette[0] ?? colors.bgFloating,
    ...inkOf(palette),
    background: backgroundOf(theme),
    border,
    texture: theme.texture,
    effect: effectFx(theme)
  }
}
