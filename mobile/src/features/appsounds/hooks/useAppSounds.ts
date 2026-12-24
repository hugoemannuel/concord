import { useEffect } from 'react'
import { API_BASE_URL } from '../../../shared/lib/config'
import { useAuthStore } from '../../auth/store/authStore'
import { setSoundChooser } from '../../call/lib/sounds/soundPlayer'
import { chooseSound } from '../lib/chooseSound'
import { useAppSoundsStore } from '../store/appSoundsStore'

/** Liga os sons escolhidos (Configurações → Notificações) ao playSound e os carrega a cada login. */
export function useAppSounds(): void {
  const userId = useAuthStore((s) => s.user?.id)
  useEffect(() => {
    setSoundChooser((name) => {
      const { settings, custom } = useAppSoundsStore.getState()
      return chooseSound(name, settings, custom, API_BASE_URL)
    })
    return () => setSoundChooser(null)
  }, [])
  useEffect(() => {
    if (!userId) return
    void useAppSoundsStore.getState().load()
    return () => useAppSoundsStore.getState().reset()
  }, [userId])
}
