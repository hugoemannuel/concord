import { create } from 'zustand'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import { getPersonalNote, putPersonalNote } from '../api/personalNotes'

// As minhas notas já abertas nesta sessão: userId -> nota ("" = sem nota). Só
// em memória: a nota não fica gravada no aparelho.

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
    const sameSession = sessionGuard()
    const before = get().notes[userId]
    set((s) => ({ failed: { ...s.failed, [userId]: false } }))
    try {
      const { note } = await getPersonalNote(userId)
      // Gravada enquanto a leitura vinha: vale a gravada.
      if (sameSession() && get().notes[userId] === before) get().apply(userId, note)
    } catch {
      if (sameSession()) set((s) => ({ failed: { ...s.failed, [userId]: true } }))
    }
  },

  save: async (userId, note) => {
    const sameSession = sessionGuard()
    const saved = await putPersonalNote(userId, note)
    if (sameSession()) get().apply(userId, saved.note)
  },

  apply: (userId, note) => set((s) => ({ notes: { ...s.notes, [userId]: note } })),

  reset: () => set({ notes: {}, failed: {} })
}))
