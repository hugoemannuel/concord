import { useEffect } from 'react'
import { useSearchStore } from '../store/searchStore'

/** Um resultado da busca pediu esta sala: quando as mensagens carregam, pula até a mensagem (e limpa o pedido). */
export function useSearchJump(room: string, ready: boolean, jumpTo: (messageId: string) => void): void {
  const pending = useSearchStore((s) => s.pendingJump)
  useEffect(() => {
    if (!pending || pending.room !== room || !ready) return
    useSearchStore.getState().clearJump()
    jumpTo(pending.messageId)
  }, [pending, room, ready, jumpTo])
}
