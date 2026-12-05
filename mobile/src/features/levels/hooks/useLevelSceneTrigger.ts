import { useEffect } from 'react'
import { useLevelStore } from '../store/levelStore'
import { useLevelSceneStore } from '../store/levelSceneStore'
import { useLevelBannerStore } from '../store/levelBannerStore'

/** Quando o MEU nível sobe (level:update), pede a faixa e a cena; o primeiro valor carregado não conta. */
export function useLevelSceneTrigger(): void {
  useEffect(
    () =>
      useLevelStore.subscribe((state, prev) => {
        const now = state.me
        const before = prev.me
        if (!now || !before || now.user_id !== before.user_id) return
        if (now.level <= before.level) return
        useLevelBannerStore.getState().show(now.level, before.level)
        useLevelSceneStore.getState().show(now.level, before.level)
      }),
    []
  )
}
