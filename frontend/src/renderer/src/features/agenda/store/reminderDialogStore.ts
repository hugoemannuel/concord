import { create } from 'zustand'

/** A mensagem para a qual se está pedindo lembrete (uma janela por vez no app). */
interface ReminderDialogState {
  messageId: string | null
  open: (messageId: string) => void
  close: () => void
}

export const useReminderDialogStore = create<ReminderDialogState>((set) => ({
  messageId: null,
  open: (messageId) => set({ messageId }),
  close: () => set({ messageId: null })
}))
