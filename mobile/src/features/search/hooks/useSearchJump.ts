import { useEffect } from 'react'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { useSearchStore } from '../store/searchStore'

/**
 * Um resultado da busca pediu esta sala: quando as mensagens carregam, pula até a mensagem (e limpa o pedido). Só a
 * sala da frente atende: com o tópico por cima, o canal de baixo também está montado e gastaria o pedido escondido.
 */
export function useSearchJump(room: string, ready: boolean, jumpTo: (messageId: string) => void): void {
  const pending = useSearchStore((s) => s.pendingJump)
  const inFront = useActiveRoomStore((s) => s.active !== null && `${s.active.kind}:${s.active.id}` === room)
  useEffect(() => {
    if (!pending || pending.room !== room || !ready || !inFront) return
    useSearchStore.getState().clearJump()
    jumpTo(pending.messageId)
  }, [pending, room, ready, inFront, jumpTo])
}
