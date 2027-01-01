import { MAIN_MIN_WIDTH, SERVER_RAIL_WIDTH } from '../../../shared/lib/sidebarWidth'
import { clampTo } from '../../call/lib/liveSize'

// Largura do chat ao lado da chamada no canal de voz: alargar o chat é o
// mesmo que diminuir a live. Puro, sem React.

const MIN = 288
const MAX = 800
/** Passo das setas do teclado. */
export const VOICE_CHAT_STEP = 32

/** Até onde dá para arrastar com esta janela e esta barra de canais. */
export function voiceChatRange(viewport: number, channels: number): { min: number; max: number } {
  const room = viewport - SERVER_RAIL_WIDTH - channels - MAIN_MIN_WIDTH
  return { min: MIN, max: clampTo(room, MIN, MAX) }
}

/** Largura de verdade; sem escolha (null), um terço da janela. */
export function voiceChatWidth(
  preferred: number | null,
  viewport: number,
  channels: number
): number {
  const { min, max } = voiceChatRange(viewport, channels)
  return Math.round(clampTo(preferred ?? clampTo(viewport * 0.32, MIN, 416), min, max))
}
