import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { clearTray } from '../lib/tray'

/** A conversa que a pessoa abre (ou para a qual volta) perde os avisos que ela tinha na bandeja. */
export function useTrayCleanup(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  useEffect(() => {
    if (!signedIn) return
    const clearOpen = (): void => {
      const { active } = useActiveRoomStore.getState()
      if (active && AppState.currentState === 'active') void clearTray(active)
    }
    clearOpen()
    const offRooms = useActiveRoomStore.subscribe((now, before) => {
      if (now.active !== before.active) clearOpen()
    })
    const app = AppState.addEventListener('change', clearOpen)
    return () => {
      offRooms()
      app.remove()
    }
  }, [signedIn])
}
