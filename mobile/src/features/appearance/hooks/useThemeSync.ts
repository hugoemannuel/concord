import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { paintNativeNow, refreshSavedTheme, savedPreference } from '../lib/applyTheme'
import { useCustomThemesStore } from '../store/customThemesStore'

/** Pinta o que é do Android ao abrir e, com um tema próprio em uso, confere se ele mudou em outro aparelho. */
export function useThemeSync(): void {
  const userId = useAuthStore((s) => s.user?.id)
  useEffect(paintNativeNow, [])
  useEffect(() => {
    if (!userId || !savedPreference().startsWith('custom-')) return
    void useCustomThemesStore.getState().load().then(() => {
      const { loaded, themes } = useCustomThemesStore.getState()
      if (loaded) refreshSavedTheme(themes)
    })
  }, [userId])
}
