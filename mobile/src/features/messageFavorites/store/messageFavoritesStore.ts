import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { addMessageFavorite, listMessageFavoriteIds, removeMessageFavorite } from '../api/messageFavorites'

/** Limite de favoritas por pessoa (o mesmo do backend). */
export const MAX_MESSAGE_FAVORITES = 500

/** As minhas mensagens favoritas (só os ids: dizem ao menu da mensagem se ela já é favorita). */
interface MessageFavoritesState {
  ids: Record<string, true>
  /** De quem são os ids (trocar de conta recarrega); null = ainda não carregou. */
  ownerId: string | null
  loadIds: (userId: string) => Promise<void>
  /** Marca ou desmarca na hora; se o servidor recusar, desfaz e devolve o aviso (null = deu certo). */
  toggle: (messageId: string) => Promise<string | null>
  reset: () => void
}

function failureMessage(err: unknown, adding: boolean): string {
  if (adding && err instanceof ApiError && err.status === 409) return `Limite de ${MAX_MESSAGE_FAVORITES} mensagens favoritas.`
  return adding ? 'Não foi possível favoritar a mensagem.' : 'Não foi possível remover das favoritas.'
}

function setId(ids: Record<string, true>, messageId: string, on: boolean): Record<string, true> {
  const next = { ...ids }
  if (on) next[messageId] = true
  else delete next[messageId]
  return next
}

export const useMessageFavoritesStore = create<MessageFavoritesState>()((set, get) => ({
  ids: {},
  ownerId: null,
  loadIds: async (userId) => {
    if (get().ownerId === userId) return
    try {
      const ids = await listMessageFavoriteIds()
      set({ ids: Object.fromEntries(ids.map((id) => [id, true as const])), ownerId: userId })
    } catch {
      // Sem os ids, o menu mostra "Favoritar"; o servidor não duplica.
    }
  },
  toggle: async (messageId) => {
    const adding = !get().ids[messageId]
    set((s) => ({ ids: setId(s.ids, messageId, adding) }))
    try {
      await (adding ? addMessageFavorite(messageId) : removeMessageFavorite(messageId))
      return null
    } catch (err) {
      set((s) => ({ ids: setId(s.ids, messageId, !adding) }))
      return failureMessage(err, adding)
    }
  },
  reset: () => set({ ids: {}, ownerId: null })
}))
