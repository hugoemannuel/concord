import { realtime } from '../../../shared/api/realtime'

/** Quantas telas abertas usam cada sala: com o canal embaixo do tópico, fechar a de cima não pode desligar a outra. */
const open = new Map<string, number>()

/** Assina a sala enquanto alguma tela a usa; devolve o "sair". */
export function joinRoom(room: string): () => void {
  open.set(room, (open.get(room) ?? 0) + 1)
  realtime.subscribe(room)
  return () => {
    const left = (open.get(room) ?? 1) - 1
    if (left > 0) {
      open.set(room, left)
      return
    }
    open.delete(room)
    realtime.unsubscribe(room)
  }
}
