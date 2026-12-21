import { useAuthStore } from '../../auth/store/authStore'
import { sendReaction } from '../api/reactions'
import { hasUserReacted } from '../lib/reactions'
import { withReaction } from '../lib/reactionToggle'
import { useChatStore, type RoomKey } from './chatStore'

/**
 * Põe ou tira a minha reação: muda na tela na hora e desfaz se o servidor
 * recusar (o erro segue para quem chamou).
 */
export async function toggleReaction(room: RoomKey, messageId: string, emoji: string): Promise<void> {
  const meId = useAuthStore.getState().user?.id
  if (!meId) return
  const target = (useChatStore.getState().messagesByRoom[room] ?? []).find((m) => m.id === messageId)
  const add = !hasUserReacted(target?.reactions, emoji, meId)
  const apply = (adding: boolean): void =>
    useChatStore.setState((state) => ({
      messagesByRoom: withReaction(state.messagesByRoom, room, messageId, emoji, meId, adding)
    }))

  apply(add)
  try {
    await sendReaction(room, messageId, emoji, add)
  } catch (err) {
    apply(!add)
    throw err
  }
}
