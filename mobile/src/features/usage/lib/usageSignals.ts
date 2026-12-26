import { DEFAULT_THEME, isCustomThemeKey } from '../../appearance/lib/themes'
import { useCameraStore } from '../../call/store/cameraStore'
import { useRetrospectivaStore } from '../../retrospectiva/store/retrospectivaStore'
import { readSavedTheme } from '../../../shared/theme/savedTheme'
import type { AppFeature } from './usageFeatures'

/** Uma função vista de fora, só lendo os stores: nenhum deles sabe da contagem. */
export interface UsageSignal {
  feature: AppFeature
  stores: { subscribe: (listener: () => void) => () => void }[]
  on: () => boolean
  /** 'ato': conta quando liga. 'estado': fica ligado o tempo todo; conta uma vez por dia de uso. */
  kind: 'ato' | 'estado'
}

// O tema vale desde a abertura do app (trocar reinicia, ADR 0134): não há store para assinar.
const theme = (): string => readSavedTheme()?.preference ?? DEFAULT_THEME

export const USAGE_SIGNALS: UsageSignal[] = [
  { feature: 'camera', stores: [useCameraStore], on: () => useCameraStore.getState().on, kind: 'ato' },
  { feature: 'retrospectiva', stores: [useRetrospectivaStore], on: () => useRetrospectivaStore.getState().story !== null, kind: 'ato' },
  { feature: 'tema', stores: [], on: () => theme() !== DEFAULT_THEME && !isCustomThemeKey(theme()), kind: 'estado' },
  { feature: 'tema_proprio', stores: [], on: () => isCustomThemeKey(theme()), kind: 'estado' }
]
