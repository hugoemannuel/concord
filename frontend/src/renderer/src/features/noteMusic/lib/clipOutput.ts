import { routeElementToOutput } from '../../call/lib/voiceOutput'

/** Abaixo das vozes: é uma música de fundo, não pode atropelar a conversa. */
const GAIN = 0.6

export interface ClipSource {
  src: string
  startMs: number
  lengthMs: number
}

/**
 * Toca o pedaço pela mesma saída das vozes e da mesa de áudio (o dispositivo e o
 * volume de Configurações → Voz). Devolve o "parar"; onEnd avisa uma vez, com
 * `failed` quando não deu para tocar.
 */
export function playSource(source: ClipSource, onEnd: (failed: boolean) => void): () => void {
  const el = new Audio()
  // CORS: o Web Audio só lê a mídia de outra origem com a requisição anônima.
  el.crossOrigin = 'anonymous'
  el.src = source.src
  if (source.startMs > 0) el.currentTime = source.startMs / 1000
  const route = routeElementToOutput(el, GAIN)

  let over = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const end = (failed: boolean): void => {
    if (over) return
    over = true
    clearTimeout(timer)
    el.pause()
    route.stop()
    onEnd(failed)
  }
  el.addEventListener('playing', () => {
    clearTimeout(timer)
    const left = source.startMs + source.lengthMs - el.currentTime * 1000
    timer = setTimeout(() => end(false), Math.max(0, left))
  })
  el.addEventListener('ended', () => end(false), { once: true })
  el.addEventListener('error', () => end(true), { once: true })
  el.play().catch(() => end(true))
  return () => end(false)
}
