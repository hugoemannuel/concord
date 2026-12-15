import { useMemo } from 'react'
import { useThemeStore } from '../../settings/store/themeStore'
import { NATAL_THEME_ID } from '../../seasonal/lib/natalSeason'
import { seasonalLevelUpEffects, type SeasonalLevelUpEffects } from '../lib/natalLevelUp'

/**
 * Os efeitos de uma subida de nível, com o toque de Natal quando o tema de
 * Natal está em vigor (o tema sai em janeiro e as animações voltam sozinhas).
 */
export function useLevelUpEffects(
  celebration: { level: number; previous: number } | null | undefined
): SeasonalLevelUpEffects | null {
  const natal = useThemeStore((s) => s.theme === NATAL_THEME_ID)
  return useMemo(
    () =>
      celebration ? seasonalLevelUpEffects(celebration.level, celebration.previous, natal) : null,
    [celebration, natal]
  )
}
