import type { ClipRange } from '../noteMusic'

// Contas do trecho em PCM, sem Web Audio (dá para testar fora do navegador).

const FADE_IN_MS = 30
const FADE_OUT_MS = 400

/** O pedaço de um canal, com a entrada e a saída suaves (sem estalo no corte). */
export function sliceChannel(channel: Float32Array, rate: number, range: ClipRange): Float32Array {
  const from = Math.round((range.startMs / 1000) * rate)
  const out = channel.slice(from, from + Math.round((range.lengthMs / 1000) * rate))
  const fadeIn = Math.min(out.length, Math.round((FADE_IN_MS / 1000) * rate))
  const fadeOut = Math.min(out.length, Math.round((FADE_OUT_MS / 1000) * rate))
  for (let i = 0; i < fadeIn; i++) out[i] *= i / fadeIn
  for (let i = 0; i < fadeOut; i++) out[out.length - 1 - i] *= i / fadeOut
  return out
}

/** Todos os canais num só. */
export function toMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 1) return channels[0]
  return channels[0].map((_, i) => channels.reduce((sum, c) => sum + c[i], 0) / channels.length)
}
