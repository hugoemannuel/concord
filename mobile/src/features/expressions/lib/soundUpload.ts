import { createAudioPlayer } from 'expo-audio'
import type { PickedFile } from '../../chat/lib/attachments'

// Adaptado do desktop (call/lib/soundUpload.ts): os limites e os textos do envio de sons; o arquivo vem do aparelho.

export const MAX_SOUND_BYTES = 5 * 1024 * 1024
const MIN_DURATION_MS = 100
const MAX_DURATION_MS = 15_000
export const MAX_SOUND_NAME = 32

/** Por que o áudio não serve, ou null. */
export function soundFileError(file: { size: number }, durationMs: number): string | null {
  if (file.size > MAX_SOUND_BYTES) return 'O arquivo excede o limite de 5 MB.'
  const valid = durationMs >= MIN_DURATION_MS && durationMs <= MAX_DURATION_MS
  return valid ? null : 'O áudio precisa ser válido e ter entre 0,1s e 15s de duração.'
}

export const soundNameFromFile = (filename: string): string => filename.replace(/\.[^.]+$/, '').slice(0, MAX_SOUND_NAME)

const LOAD_TIMEOUT_MS = 5000
const POLL_MS = 100

/** A duração do áudio em ms; 0 se o aparelho não conseguiu abrir o arquivo. */
export async function readSoundDuration(file: Pick<PickedFile, 'uri'>): Promise<number> {
  const player = createAudioPlayer({ uri: file.uri })
  try {
    for (let waited = 0; waited < LOAD_TIMEOUT_MS; waited += POLL_MS) {
      if (player.duration > 0) return Math.round(player.duration * 1000)
      await new Promise((resolve) => setTimeout(resolve, POLL_MS))
    }
    return 0
  } finally {
    player.remove()
  }
}
