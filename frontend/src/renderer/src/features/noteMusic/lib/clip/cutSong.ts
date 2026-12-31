import type { ClipRange } from '../noteMusic'
import { MIN_CLIP_MS } from './limits'
import { canEncodeOpus, encodeOpus } from './opus'
import { sliceChannel, toMono } from './pcm'
import { monoWav } from './wav'

// Corta e comprime o trecho no próprio aparelho (ADR 0165): o arquivo inteiro
// nunca sai dele, e o servidor não gasta CPU. O app Android roda este mesmo
// código num WebView (scripts/build-note-clip.mjs).

export interface SongClip {
  data: Uint8Array
  type: 'audio/webm' | 'audio/wav'
  durationMs: number
}

const WAV_RATE = 16_000
const LONG_SONG_MS = 5 * 60_000

/** Música longa abre com metade das amostras: o som aberto ocupa a memória inteira de uma vez. */
export const decodeRate = (songMs: number): number => (songMs > LONG_SONG_MS ? 24_000 : 48_000)

export async function cutSong(file: ArrayBuffer, range: ClipRange, songMs: number): Promise<SongClip> {
  const opusRate = decodeRate(songMs)
  const opus = await canEncodeOpus(2, opusRate)
  const rate = opus ? opusRate : WAV_RATE
  const song = await new OfflineAudioContext(2, 1, rate).decodeAudioData(file)
  const count = Math.min(2, song.numberOfChannels)
  const channels = Array.from({ length: count }, (_, i) => sliceChannel(song.getChannelData(i), rate, range))
  if (channels[0].length === 0) throw new Error('trecho vazio')
  // O som aberto pode ter uns milissegundos a menos que a duração lida do arquivo: o servidor pede 1 s.
  const openedMs = Math.floor((channels[0].length / rate) * 1000)
  const durationMs = Math.max(MIN_CLIP_MS, Math.min(range.lengthMs, openedMs))
  if (opus) return { data: await encodeOpus(channels, rate), type: 'audio/webm', durationMs }
  return { data: monoWav(toMono(channels), rate), type: 'audio/wav', durationMs }
}
