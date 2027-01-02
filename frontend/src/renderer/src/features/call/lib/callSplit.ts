import { clampTo, STAGE_STEP } from './liveSize'

// Chamada da DM ou do grupo com a conversa embaixo: quanto da altura é da
// chamada (1 = ela inteira, sem a conversa, como sempre foi). Puro, sem React.

/** Menos que isso não cabem o palco e os controles. */
export const CALL_MIN_PX = 300
/** Uma ou duas mensagens e o campo de escrever. */
export const CHAT_MIN_PX = 220
/** Janela com lugar para as duas; abaixo disso vale o layout de antes. */
export const SPLIT_QUERY = '(min-width: 768px) and (min-height: 640px)'

/** Fração da chamada com a divisória em `callPx`; quase no fundo, a conversa fecha. */
export function splitShare(callPx: number, total: number): number {
  const largest = total - CHAT_MIN_PX
  if (largest < CALL_MIN_PX || callPx > total - CHAT_MIN_PX / 2) return 1
  return clampTo(callPx, CALL_MIN_PX, largest) / total
}

/** Setas ↑/↓ movem a divisória; Home e End, a menor e a maior chamada. */
export function splitKeyStep(share: number, key: string, total: number): number | null {
  const largest = total - CHAT_MIN_PX
  const px = share * total
  if (key === 'ArrowUp') return splitShare(Math.min(px - STAGE_STEP * total, largest), total)
  if (key === 'ArrowDown') return px >= largest ? 1 : splitShare(px + STAGE_STEP * total, total)
  if (key === 'Home') return splitShare(0, total)
  return key === 'End' ? 1 : null
}
