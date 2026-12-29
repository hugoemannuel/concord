// O efeito animado no fundo do app: os campos do tema viram o efeito do cartão de perfil, para o mesmo motor
// desenhar (adaptado do desktop, appearance/lib/themeBackdrop.ts). Puro.
import type { ThemeArtLook } from '../../../shared/theme/savedTheme'
import { effectFx, type EffectFx } from '../../profile/lib/cardLook'
import { resolveProfileTheme } from '../../profile/lib/profileTheme'
import { toProfileEffect } from './backdropEditor'
import { DEFAULT_BACKDROP } from './themeInput'

/** O efeito a desenhar; null = nenhum. Tema salvo antes de um ajuste existir fica no padrão dele. */
export function backdropFx(effect: ThemeArtLook['effect']): EffectFx | null {
  return effect ? effectFx(resolveProfileTheme(toProfileEffect({ ...DEFAULT_BACKDROP, ...effect }))) : null
}
