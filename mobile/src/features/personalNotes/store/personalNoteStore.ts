import { create } from 'zustand'
import { getPersonalNote, putPersonalNote } from '../api/personalNotes'
import { accountGuard } from './friendNicknameStore'

/** As minhas notas já abertas nesta sessão: userId -> nota ("" = sem nota). Só em memória. */
interface PersonalNoteState {
  notes: Record<string, string>
  /** Quem não deu para ler: o campo não abre vazio por cima de uma nota que existe. */
  failed: Record<string, boolean>
  load: (userId: string) => Promise<void>
  save: (userId: string, note: string) => Promise<void>
  apply: (userId: string, note: string) => void
  reset: () => void
}

export const usePersonalNoteStore = create<PersonalNoteState>()((set, get) => ({
  notes: {},
  failed: {},
  load: async (userId) => {
    const sameAccount = accountGuard()
    const before = get().notes[userId]
    set((s) => ({ failed: { ...s.failed, [userId]: false } }))
    try {
      const { note } = await getPersonalNote(userId)
      // Gravada enquanto a leitura vinha: vale a gravada.
      if (sameAccount() && get().notes[userId] === before) get().apply(userId, note)
    } catch {
      if (sameAccount()) set((s) => ({ failed: { ...s.failed, [userId]: true } }))
    }
  },
  save: async (userId, note) => {
    const sameAccount = accountGuard()
    const saved = await putPersonalNote(userId, note)
    if (sameAccount()) get().apply(userId, saved.note)
  },
  apply: (userId, note) => set((s) => ({ notes: { ...s.notes, [userId]: note } })),
  reset: () => set({ notes: {}, failed: {} })
}))
