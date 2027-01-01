// Cópia adaptada do desktop (frontend/src/renderer/src/features/noteMusic/lib/songFile.ts): o corte roda na ClipPage.
import { File } from 'expo-file-system'
import { readSoundDuration } from '../../expressions/lib/soundUpload'
import type { ClipBridge } from './clipBridge'
import { noteMusicSaveError, songDurationError, songFileError, suggestedTitle, UNREADABLE_SONG, type ClipRange } from './noteMusic'
import type { NoteMusicTarget } from './target'

/** A música aberta no aparelho: nada dela foi enviado ainda. */
export interface Song {
  uri: string
  name: string
  durationMs: number
}

/** O arquivo como o seletor do Android entrega. */
export interface PickedSong {
  uri: string
  name: string
  mimeType?: string
  size?: number
}

export type OpenedSong = { song: Song; title: string } | { error: string }

/** Confere o arquivo e o entrega à página que corta (que também lê o nome da música). */
export async function openSong(picked: PickedSong, bridge: ClipBridge): Promise<OpenedSong> {
  const { uri, name, mimeType = '', size = 0 } = picked
  const fileError = songFileError({ mimeType, size })
  if (fileError) return { error: fileError }
  try {
    const durationMs = await readSoundDuration({ uri })
    const durationError = songDurationError(durationMs)
    if (durationError) return { error: durationError }
    const tagged = await bridge.open(await new File(uri).base64())
    return { song: { uri, name, durationMs }, title: suggestedTitle(tagged, name) }
  } catch {
    return { error: UNREADABLE_SONG }
  }
}

export interface MusicDraft {
  song: Song
  range: ClipRange
  title: string
  text: string
}

/** Corta e salva. Devolve o erro para mostrar, ou null; `onSending` avisa que o corte acabou. */
export async function saveSong(draft: MusicDraft, bridge: ClipBridge, target: NoteMusicTarget, onSending: () => void): Promise<string | null> {
  const { song, range, title, text } = draft
  const clip = await bridge.cut(range, song.durationMs).catch(() => null)
  if (!clip) return UNREADABLE_SONG
  onSending()
  try {
    await target.save(clip, title.trim(), text.trim())
    return null
  } catch (err) {
    return noteMusicSaveError(err)
  }
}
