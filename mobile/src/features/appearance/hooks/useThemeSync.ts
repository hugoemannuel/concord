import { useEffect } from 'react'
import { readSavedTheme } from '../../../shared/theme/savedTheme'
import { useAuthStore } from '../../auth/store/authStore'
import { currentPreference, paintNative, refreshSavedTheme } from '../lib/applyTheme'
import { useCustomThemesStore } from '../store/customThemesStore'

/** Pinta o que é do Android ao abrir e, com um tema próprio em uso, confere se ele mudou em outro aparelho. */
export function useThemeSync(): void {
  const userId = useAuthStore((s) => s.user?.id)
  useEffect(() => paintNative(readSavedTheme()), [])
  useEffect(() => {
    if (!userId || !currentPreference().startsWith('custom-')) return
    void useCustomThemesStore.getState().load().then(() => {
      const { loaded, themes } = useCustomThemesStore.getState()
      if (loaded) refreshSavedTheme(themes)
    })
  }, [userId])
}
