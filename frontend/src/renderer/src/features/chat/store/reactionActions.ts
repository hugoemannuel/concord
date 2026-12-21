import { useAuthStore } from '../../auth/store/authStore'
import { sendReaction } from '../api/reactions'
import { myReactionForm, nextReactionForm, type ReactionForm, type ReactionWant } from '../lib/reactions'
import { withReaction } from '../lib/reactionToggle'
import { useChatStore, type RoomKey } from './chatStore'
import { markOwnSuper } from './ownSuperReactions'
import { useSuperBurstStore } from './superBurstStore'

/**
 * Reage como pedido (`want`): muda na tela na hora e volta ao que era se o
 * servidor recusar (o erro segue para quem chamou). A super reação já anima
 * aqui; o eco do WS que chega depois não repete (ownSuperReactions).
 */
export async function react(
  room: RoomKey,
  messageId: string,
  emoji: string,
  want: ReactionWant = 'toggle'
): Promise<void> {
  const meId = useAuthStore.getState().user?.id
  if (!meId) return
  const target = (useChatStore.getState().messagesByRoom[room] ?? []).find((m) => m.id === messageId)
  const before = myReactionForm(target?.reactions, emoji, meId)
  const next = nextReactionForm(before, want)
  const apply = (form: ReactionForm | null): void =>
    useChatStore.setState((state) => ({
      messagesByRoom: withReaction(state.messagesByRoom, room, messageId, emoji, meId, form)
    }))

  apply(next)
  if (next === 'super') {
    markOwnSuper(messageId, emoji)
    useSuperBurstStore.getState().play(messageId, emoji)
  }
  try {
    await sendReaction(room, messageId, emoji, next)
  } catch (err) {
    apply(before)
    throw err
  }
}
