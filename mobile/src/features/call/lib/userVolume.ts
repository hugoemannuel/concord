/** Volume e "silenciar" de uma pessoa da chamada, só para mim (como no Discord e no desktop). */
export interface UserAudio {
  /** 0 a 2 (1 = 100%): acima de 100% é reforço, para quem fala baixo. */
  volume: number
  muted: boolean
}

/** Teto do volume de uma pessoa e da transmissão dela: 200%. */
export const USER_VOLUME_MAX = 2

export const DEFAULT_USER_AUDIO: UserAudio = { volume: 1, muted: false }

const STREAM_PREFIX = 'screen:'

/** Chave do som da transmissão de alguém: tem o volume dela, separado do da voz. */
export const streamAudioKey = (userId: string): string => `${STREAM_PREFIX}${userId}`

/** Volume que de fato sai no alto-falante para essa pessoa. */
export function outputVolume(audio: UserAudio | undefined): number {
  const { volume, muted } = audio ?? DEFAULT_USER_AUDIO
  return muted ? 0 : volume
}

export const clampVolume = (volume: number, max = 1): number => Math.min(max, Math.max(0, volume))

/** Um passo (de 10%) para cima (`1`) ou para baixo (`-1`). */
export function stepVolume(volume: number, direction: 1 | -1, max = 1): number {
  return clampVolume(Math.round(volume * 10 + direction) / 10, max)
}

export const volumePercent = (volume: number): string => `${Math.round(volume * 100)}%`

/** O volume de cada som que chega. Quem não está na lista sai em 100%. */
export interface RemoteVolumes {
  /** Volume geral de saída, por cima do de cada um. */
  master: number
  /** O quanto da música do Maestro sai agora: baixa quando alguém fala. */
  music: number
  /** Voz, por pessoa. */
  voice: Record<string, number>
  /** Som da transmissão, por quem transmite. */
  stream: Record<string, number>
}

interface VolumeInput {
  settings: Record<string, UserAudio>
  master: number
  music: number
  /** Transmissões no ar e a única que eu quero ouvir (null = todas). */
  sharers: string[]
  soloId: string | null
}

/** Junta o que eu escolhi para cada pessoa, para cada transmissão e o "Ouvir só esta live". */
export function remoteVolumes({ settings, master, music, sharers, soloId }: VolumeInput): RemoteVolumes {
  const voice: Record<string, number> = {}
  const stream: Record<string, number> = {}
  for (const [key, audio] of Object.entries(settings)) {
    if (key.startsWith(STREAM_PREFIX)) stream[key.slice(STREAM_PREFIX.length)] = outputVolume(audio)
    else voice[key] = outputVolume(audio)
  }
  if (soloId !== null) for (const id of sharers) if (id !== soloId) stream[id] = 0
  return { master, music, voice, stream }
}

/** O volume que sai de quem está na sala: a voz (no Maestro, a música) e a transmissão. Com o fone desligado, nada. */
export function peerVolumes(volumes: RemoteVolumes, peer: { id: string; maestro: boolean }, listening: boolean): { voice: number; stream: number } {
  const master = listening ? volumes.master : 0
  const music = peer.maestro ? volumes.music : 1
  return { voice: master * (volumes.voice[peer.id] ?? 1) * music, stream: master * (volumes.stream[peer.id] ?? 1) }
}
