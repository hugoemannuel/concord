import { create } from 'zustand'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import { withNickname } from '../../servers/lib/serverNames'
import { listFriendNicknames, putFriendNickname } from '../api/personalNotes'
import { nicknamesFrom, type Nicknames } from '../lib/friendNames'

// Os apelidos que dei a amigos: userId -> apelido. Só entra aqui quem é amigo
// agora (o servidor confere), então ninguém mais precisa olhar a amizade.

interface FriendNicknameState {
  nicknames: Nicknames
  load: () => Promise<void>
  /** Grava no servidor (vazio tira) e aplica como ele devolveu. */
  save: (userId: string, nickname: string) => Promise<void>
  /** Mudou nesta sessão ou em outra minha. */
  apply: (userId: string, nickname: string) => void
  reset: () => void
}

export const useFriendNicknameStore = create<FriendNicknameState>()((set, get) => ({
  nicknames: {},

  load: async () => {
    const sameSession = sessionGuard()
    const before = get().nicknames
    try {
      const list = await listFriendNicknames()
      if (!sameSession()) return
      // Um apelido mudou enquanto a lista vinha: ela pode estar velha.
      if (get().nicknames !== before) return await get().load()
      set({ nicknames: nicknamesFrom(before, Array.isArray(list) ? list : []) })
    } catch (err) {
      console.error('[friendNicknameStore] load error:', err)
    }
  },

  save: async (userId, nickname) => {
    const sameSession = sessionGuard()
    const saved = await putFriendNickname(userId, nickname)
    if (sameSession()) get().apply(userId, saved.nickname)
  },

  apply: (userId, nickname) => set((s) => ({ nicknames: withNickname(s.nicknames, userId, nickname) })),

  reset: () => set({ nicknames: {} })
}))

/** Para quem não é componente (notificação, aviso da call). */
export const friendNicknames = (): Nicknames => useFriendNicknameStore.getState().nicknames
