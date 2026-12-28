import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { addMessageFavorite, listMessageFavoriteIds, listMessageFavorites, removeMessageFavorite, type MessageFavorite } from '../api/messageFavorites'

/** Limite de favoritas por pessoa (o mesmo do backend). */
export const MAX_MESSAGE_FAVORITES = 500

/** As minhas mensagens favoritas: os ids dizem ao menu da mensagem se ela já é favorita; a lista só carrega na tela. */
interface MessageFavoritesState {
  ids: Record<string, true>
  /** De quem são os ids (trocar de conta recarrega); null = ainda não carregou. */
  ownerId: string | null
  /** A lista da tela; null = ainda não abriu. */
  items: MessageFavorite[] | null
  listFailed: boolean
  loadIds: (userId: string) => Promise<void>
  loadList: () => Promise<void>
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
  items: null,
  listFailed: false,
  loadIds: async (userId) => {
    if (get().ownerId === userId) return
    try {
      const ids = await listMessageFavoriteIds()
      set({ ids: Object.fromEntries(ids.map((id) => [id, true as const])), ownerId: userId })
    } catch {
      // Sem os ids, o menu mostra "Favoritar"; o servidor não duplica.
    }
  },
  loadList: async () => {
    set({ listFailed: false })
    try {
      const items = await listMessageFavorites()
      set({ items, ids: Object.fromEntries(items.map((f) => [f.message_id, true as const])) })
    } catch {
      set({ listFailed: true })
    }
  },
  toggle: async (messageId) => {
    const adding = !get().ids[messageId]
    const before = get().items
    set((s) => ({ ids: setId(s.ids, messageId, adding), items: adding ? s.items : (s.items?.filter((f) => f.message_id !== messageId) ?? null) }))
    try {
      await (adding ? addMessageFavorite(messageId) : removeMessageFavorite(messageId))
      return null
    } catch (err) {
      set((s) => ({ ids: setId(s.ids, messageId, !adding), items: before }))
      return failureMessage(err, adding)
    }
  },
  reset: () => set({ ids: {}, ownerId: null, items: null, listFailed: false })
}))
