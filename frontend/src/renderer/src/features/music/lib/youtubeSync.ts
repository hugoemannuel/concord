import { PLAYER } from './youtubePlayer'

// Mantém o player de cada pessoa no mesmo ponto da música, sem brigar com ela (pausou, fica
// pausado) nem com o anúncio (durante ele o tempo da música não anda, então não se mexe).

/** Diferença tolerada, em segundos: corrigir menos que isso dá um engasgo a cada ajuste. */
export const DRIFT_SEC = 1.5
/** Do play ao som o player leva de 0,5 s (já pronto) a 1,5 s (computador ocupado): o play sai antes, para o som sair na hora. */
export const PLAY_AHEAD_SEC = 1
/** Espera entre dois ajustes, para o player terminar de carregar o trecho. */
export const SEEK_REST_MS = 5000

export interface PlayerView {
  /** null = o player ainda não respondeu. */
  state: number | null
  time: number
  /** O tempo da música andou desde a última olhada (num anúncio, não anda). */
  advancing: boolean
}

export type SyncStep = { kind: 'none' } | { kind: 'play'; from: number | null } | { kind: 'seek'; to: number }

const NONE: SyncStep = { kind: 'none' }

/** soundAt: onde a música vai estar quando o som sair. */
function firstPlay(time: number, soundAt: number): SyncStep {
  if (soundAt < 0) return NONE
  return { kind: 'play', from: Math.abs(soundAt - time) > DRIFT_SEC ? soundAt : null }
}

export function syncStep(input: {
  view: PlayerView
  /** Onde a música está agora para todo mundo (negativo = ainda não começou). */
  targetSec: number
  /** O play já foi pedido nesta música. */
  asked: boolean
  sinceSeekMs: number
}): SyncStep {
  const { view, targetSec, asked, sinceSeekMs } = input
  if (view.state === null) return NONE
  if (!asked) return firstPlay(view.time, targetSec + PLAY_AHEAD_SEC)
  const drift = Math.abs(targetSec - view.time)
  if (view.state !== PLAYER.playing || !view.advancing) return NONE
  return drift > DRIFT_SEC && sinceSeekMs >= SEEK_REST_MS ? { kind: 'seek', to: targetSec } : NONE
}

/** Volume do player (0 a 100): ele não passa de 100%, ao contrário das vozes. */
export function playerVolume(input: { deafened: boolean; maestro: number; output: number; gain: number }): number {
  if (input.deafened) return 0
  return Math.round(Math.min(1, Math.max(0, input.maestro * input.output * input.gain)) * 100)
}
