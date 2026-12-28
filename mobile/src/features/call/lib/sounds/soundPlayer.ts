import { createAudioPlayer } from 'expo-audio'
import { BASE_VOLUME, SOUNDS, type Note, type SoundName } from './soundNotes'
import { wavDataUri } from './synthWav'

/** O pouco que o player precisa ter (o AudioPlayer do expo-audio cumpre). */
export interface SoundHandle {
  seekTo: (seconds: number) => unknown
  play: () => void
  pause: () => void
  volume?: number
}

export interface SoundPlayer {
  play: (source: SoundSource) => void
  /** Cala o som no meio (o toque da chamada que foi atendida). */
  stop: (source: SoundSource) => void
}

/** O que tocar: notas sintetizadas no aparelho ou um arquivo (`key` identifica o som já pronto). */
export type SoundSource = { key: string; notes: Note[]; gain: number } | { key: string; uri: string; gain: number }

const louder = (notes: Note[], gain: number): Note[] => (gain === 1 ? notes : notes.map((n) => ({ ...n, volume: (n.volume ?? BASE_VOLUME) * gain })))

/**
 * Toca os efeitos sonoros: cada som é preparado uma vez, na primeira vez que toca, e fica num player
 * reaproveitado. Nunca lança: falha de áudio não pode derrubar a chamada.
 */
export function createSoundPlayer(make: (uri: string) => SoundHandle): SoundPlayer {
  const players = new Map<string, SoundHandle>()
  function play(source: SoundSource): void {
    try {
      let player = players.get(source.key)
      if (!player) {
        player = make('uri' in source ? source.uri : wavDataUri(louder(source.notes, source.gain)))
        // O player vai até 100%: acima disso só as notas, sintetizadas mais altas.
        if ('uri' in source) player.volume = Math.min(1, source.gain)
        players.set(source.key, player)
      }
      void player.seekTo(0)
      player.play()
    } catch {
      // sem áudio disponível: fica sem o som
    }
  }
  function stop(source: SoundSource): void {
    try {
      players.get(source.key)?.pause()
    } catch {
      // o player já foi solto: não há o que calar
    }
  }
  return { play, stop }
}

const player = createSoundPlayer((uri) => createAudioPlayer({ uri }))

/** Quem escolhe o som de cada evento (features/appsounds); null = não toca. */
export type SoundChooser = (name: SoundName) => SoundSource | null

const standard: SoundChooser = (name) => ({ key: name, notes: SOUNDS[name], gain: 1 })
let choose = standard

/** Troca quem escolhe os sons; null volta aos de sempre. */
export function setSoundChooser(next: SoundChooser | null): void {
  choose = next ?? standard
}

export function playSound(name: SoundName): void {
  const source = choose(name)
  if (source) player.play(source)
}

export function stopSound(name: SoundName): void {
  const source = choose(name)
  if (source) player.stop(source)
}
