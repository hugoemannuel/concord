// O vídeo mudo da música, alinhado ao áudio do Maestro (cópia do desktop, music/lib/music.ts). Puro.

/** O som da chamada chega com atraso, então o vídeo também. */
const AUDIO_LATENCY_MS = 250

/** Onde o vídeo deveria estar, em segundos. */
export function videoTargetSec(startedAt: number, serverOffsetMs: number, nowMs = Date.now()): number {
  return (nowMs + serverOffsetMs - startedAt - AUDIO_LATENCY_MS) / 1000
}

export type VideoSyncAction = { kind: 'none' } | { kind: 'rate'; rate: number } | { kind: 'seek'; to: number }

/** Diferença pequena se corrige acelerando de leve; grande, pulando. */
export function videoSyncAction(currentSec: number, targetSec: number): VideoSyncAction {
  const drift = targetSec - currentSec
  if (Math.abs(drift) < 0.08) return { kind: 'none' }
  if (Math.abs(drift) < 1) return { kind: 'rate', rate: drift > 0 ? 1.05 : 0.95 }
  return { kind: 'seek', to: targetSec }
}
