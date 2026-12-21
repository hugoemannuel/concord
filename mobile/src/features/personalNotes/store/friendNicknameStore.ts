import { create } from 'zustand'
import { useAuthStore } from '../../auth/store/authStore'
import { listFriendNicknames, putFriendNickname } from '../api/personalNotes'
import { nicknamesFrom, type Nicknames } from '../lib/friendNames'

/** A conta de agora ainda é a de quando o pedido saiu? */
export function accountGuard(): () => boolean {
  const id = useAuthStore.getState().user?.id
  return () => useAuthStore.getState().user?.id === id
}

interface FriendNicknameState {
  /** userId -> apelido que dei. Só vem quem é meu amigo agora (o servidor confere). */
  nicknames: Nicknames
  load: () => Promise<void>
  /** Grava no servidor (vazio tira) e aplica como ele devolveu. */
  save: (userId: string, nickname: string) => Promise<void>
  /** Mudou aqui ou em outro aparelho meu. */
  apply: (userId: string, nickname: string) => void
  reset: () => void
}

export const useFriendNicknameStore = create<FriendNicknameState>()((set, get) => ({
  nicknames: {},
  load: async () => {
    const sameAccount = accountGuard()
    const before = get().nicknames
    try {
      const list = await listFriendNicknames()
      if (!sameAccount()) return
      // Um apelido mudou enquanto a lista vinha: ela pode estar velha.
      if (get().nicknames !== before) return await get().load()
      set({ nicknames: nicknamesFrom(before, Array.isArray(list) ? list : []) })
    } catch {
      // Fica o que havia; a próxima reconexão tenta de novo.
    }
  },
  save: async (userId, nickname) => {
    const sameAccount = accountGuard()
    const saved = await putFriendNickname(userId, nickname)
    if (sameAccount()) get().apply(userId, saved.nickname)
  },
  apply: (userId, nickname) =>
    set((s) => {
      const nicknames = { ...s.nicknames }
      if (nickname) nicknames[userId] = nickname
      else delete nicknames[userId]
      return { nicknames }
    }),
  reset: () => set({ nicknames: {} })
}))

/** Para quem não é componente (aviso no app, chamada). */
export const friendNicknames = (): Nicknames => useFriendNicknameStore.getState().nicknames

/** O apelido que dei a esta pessoa; sem id (ex.: mensagem de canal), nenhum. */
export function useFriendNickname(userId: string | null | undefined): string | undefined {
  return useFriendNicknameStore((s) => (userId ? s.nicknames[userId] : undefined))
}
