import { create } from 'zustand'
import { readSavedJson, writeSavedJson } from '../../../shared/lib/savedJson'

const KEY = 'salinha.notifications-enabled'

interface NotificationPrefsState {
  /** Avisos neste aparelho (Configurações → Notificações). É do aparelho, não da conta. */
  enabled: boolean
  setEnabled: (enabled: boolean) => void
}

export const useNotificationPrefsStore = create<NotificationPrefsState>()((set) => ({
  enabled: readSavedJson(KEY) !== false,
  setEnabled: (enabled) => {
    set({ enabled })
    writeSavedJson(KEY, enabled)
  }
}))
