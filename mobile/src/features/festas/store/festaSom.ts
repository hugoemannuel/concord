import { createAudioPlayer } from 'expo-audio'
import type { FestaKind } from '../lib/agenda'

// A música de caixinha (domínio público) e os estouros. Muda no meio de uma chamada: o som do
// aparelho disputaria com a voz.

/** O pouco que o som precisa (o AudioPlayer do expo-audio cumpre). */
export interface Player {
  volume: number
  play: () => void
  pause: () => void
  seekTo: (seconds: number) => unknown
  remove: () => void
}

const FILES = {
  natal: require('../../../../assets/festas/noite-feliz.mp3'),
  ano_novo: require('../../../../assets/festas/ano-novo.mp3'),
  estouro: require('../../../../assets/festas/estouro-grave.mp3'),
  tique: require('../../../../assets/festas/tique.mp3')
}

const MUSIC = 0.45
const BURST: Record<FestaKind, number> = { natal: 0.2, ano_novo: 0.4 }
const TICK = 0.5
/** Poucos tocadores revezando: cada um segura um decodificador do aparelho. */
const VOICES = 3
const BURST_GAP_MS = 160

export interface FestaSom {
  music(): void
  burst(): void
  tick(): void
  stop(): void
}

/** Os sons de uma festa. Falha de áudio nunca derruba a cena: fica muda. */
export function createFestaSom(
  kind: FestaKind,
  muted: () => boolean,
  make: (source: number) => Player = (source) => createAudioPlayer(source) as unknown as Player
): FestaSom {
  const players: Player[] = []
  const open = (source: number, volume: number): Player | null => {
    try {
      const player = make(source)
      player.volume = volume
      players.push(player)
      return player
    } catch {
      return null
    }
  }
  const start = (player: Player | null): void => {
    if (!player || muted()) return
    try {
      void player.seekTo(0)
      player.play()
    } catch {
      // já liberado pelo sistema: segue sem o som
    }
  }

  const music = open(FILES[kind], MUSIC)
  const bursts = Array.from({ length: VOICES }, () => open(FILES.estouro, BURST[kind]))
  const tick = kind === 'ano_novo' ? open(FILES.tique, TICK) : null
  let turn = 0
  let last = 0

  return {
    music: () => start(music),
    burst: () => {
      const now = Date.now()
      if (now - last < BURST_GAP_MS) return
      last = now
      start(bursts[turn++ % VOICES])
    },
    tick: () => start(tick),
    stop: () =>
      players.splice(0).forEach((player) => {
        try {
          player.pause()
          player.remove()
        } catch {
          // já liberado
        }
      })
  }
}
