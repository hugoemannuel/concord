import { createRoomStore } from './roomStore'

/**
 * Modo lento: até quando (ms) cada sala está travada para mim, depois de mandar uma mensagem ou de o servidor dizer
 * quanto falta. Só para a faixa e o botão; quem barra de verdade é o servidor.
 */
export const slowmodeUntil = createRoomStore(0)

/** Trava a sala por `seconds` a partir de agora (não encurta uma espera maior). */
export function blockRoom(room: string, seconds: number, now = Date.now()): void {
  slowmodeUntil.update(room, (until) => Math.max(until, now + seconds * 1000))
}
