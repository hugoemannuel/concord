import { useCallback } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { addReaction, removeReaction, type RoomRef } from '../api/messageActions'
import type { Message } from '../api/messages'
import {
  applyReactionAdd,
  applyReactionRemove,
  canAddReaction,
  isReactionLimitError,
  myReactionForm,
  nextReactionForm,
  REACTION_LIMIT_TEXT,
  type ReactionForm,
  type ReactionWant
} from '../lib/reactions'
import { markOwnSuper } from '../store/ownSuperReactions'
import { useSuperBurstStore } from '../store/superBurstStore'

interface ReactionToggleInput {
  room: RoomRef
  meId: string | undefined
  patchMessage: (messageId: string, change: (m: Message) => Message) => void
}

/** Manda ao servidor a forma nova da minha reação (null = tirar). */
const send = (room: RoomRef, messageId: string, emoji: string, form: ReactionForm | null): Promise<void> =>
  form ? addReaction(room, messageId, emoji, form === 'super') : removeReaction(room, messageId, emoji)

/** A super reação anima já no toque; o eco do servidor que chega depois não repete. */
function burst(messageId: string, emoji: string): void {
  markOwnSuper(messageId, emoji)
  useSuperBurstStore.getState().play(messageId, emoji)
}

/** Reagir: muda na tela na hora e, se o servidor recusar, volta ao que era e avisa. */
export function useReactionToggle({ room, meId, patchMessage }: ReactionToggleInput) {
  return useCallback(
    (message: Message, emoji: string, want: ReactionWant = 'toggle') => {
      if (!meId) return
      const before = myReactionForm(message.reactions, emoji, meId)
      const next = nextReactionForm(before, want)
      if (next && !canAddReaction(message.reactions, emoji)) return showToast(REACTION_LIMIT_TEXT, 'error')
      const show = (form: ReactionForm | null) =>
        patchMessage(message.id, (m) => ({
          ...m,
          reactions: form ? applyReactionAdd(m.reactions, emoji, meId, form === 'super') : applyReactionRemove(m.reactions, emoji, meId)
        }))
      show(next)
      if (next === 'super') burst(message.id, emoji)
      send(room, message.id, emoji, next).catch((err: unknown) => {
        show(before)
        showToast(isReactionLimitError(err) ? REACTION_LIMIT_TEXT : 'Falha ao reagir à mensagem.', 'error')
      })
    },
    [room, meId, patchMessage]
  )
}
