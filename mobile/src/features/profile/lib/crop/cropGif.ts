// Recorta e redimensiona todos os quadros de um GIF e escreve outro GIF, com a animação e o tempo de cada um.
import { framePatches } from './gifDelta'
import { ByteSink, writeEnd, writeFrame, writeHeader } from './gifEncoder'
import { buildPalette, createIndexer, sampleColors, type Color } from './gifQuantize'
import type { Size } from './cropMath'

/** Os quadros do GIF, na ordem, já desenhados no tamanho pedido (RGBA). */
export interface FrameSource {
  count: number
  /** Desenha o quadro atual. */
  pixels: (size: Size) => Uint8Array
  durationMs: () => number
  /** Passa ao próximo; depois do último, volta ao primeiro. */
  next: () => void
  /** Volta ao primeiro quadro antes de outra passada (GIF com repetição finita trava no último). */
  reset?: () => void
}

/** Teto de quadros, como no desktop. */
export const MAX_GIF_FRAMES = 300
/** Amostras de cor somadas em todos os quadros e o lado da miniatura de onde elas saem. */
const MAX_SAMPLES = 40_000
const SAMPLE_SIDE = 96

const sampleSize = (out: Size): Size => {
  const scale = Math.min(1, SAMPLE_SIDE / Math.max(out.width, out.height))
  return { width: Math.max(1, Math.round(out.width * scale)), height: Math.max(1, Math.round(out.height * scale)) }
}

/** Devolve a vez ao app entre um quadro e outro: a tela não congela enquanto o GIF é reescrito. */
const breathe = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

async function eachFrame(source: FrameSource, visit: (i: number) => void): Promise<void> {
  for (let i = 0; i < source.count; i++) {
    visit(i)
    if (i + 1 < source.count) source.next()
    await breathe()
  }
}

export async function cropGif(source: FrameSource, out: Size): Promise<Uint8Array> {
  if (source.count > MAX_GIF_FRAMES) throw new Error(`Esse GIF tem quadros demais (o máximo é ${MAX_GIF_FRAMES}).`)
  if (source.count < 1) throw new Error('Não foi possível ler os quadros desse GIF.')

  const samples = new Map<number, Color>()
  const small = sampleSize(out)
  await eachFrame(source, () => sampleColors(samples, source.pixels(small), Math.ceil(MAX_SAMPLES / source.count)))
  const palette = buildPalette(samples)

  // GIF com repetição finita não dá a volta sozinho depois da amostragem.
  if (source.reset) source.reset()
  else source.next()

  const toIndices = createIndexer(palette)
  const frames: { indices: Uint8Array; delayMs: number }[] = []
  await eachFrame(source, () => frames.push({ indices: toIndices(source.pixels(out)), delayMs: source.durationMs() }))

  const sink = new ByteSink()
  writeHeader(sink, out.width, out.height, palette)
  for (const patch of framePatches(frames, out.width, out.height)) {
    writeFrame(sink, patch)
    await breathe()
  }
  writeEnd(sink)
  return sink.done()
}
