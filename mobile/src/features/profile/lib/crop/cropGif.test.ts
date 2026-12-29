import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cropGif, MAX_GIF_FRAMES, type FrameSource } from './cropGif'
import { decodeGif } from './gifTestDecoder'

const out = { width: 2, height: 2 }
const RED = [255, 0, 0, 255]
const BLUE = [0, 0, 255, 255]
const HOLE = [0, 0, 0, 0]

/** Fonte de quadros já prontos; a miniatura da paleta usa os mesmos pixels. */
function source(frames: { pixels: Uint8Array; delay: number }[]): FrameSource {
  let at = 0
  return {
    count: frames.length,
    pixels: () => frames[at].pixels,
    durationMs: () => frames[at].delay,
    next: () => {
      at = (at + 1) % frames.length
    }
  }
}
const frame = (delay: number, ...pixels: number[][]) => ({ delay, pixels: Uint8Array.from(pixels.flat()) })

describe('cropGif', () => {
  it('mantém os quadros, as cores e o tempo de cada um', async () => {
    const gif = decodeGif(await cropGif(source([frame(50, RED, RED, RED, RED), frame(80, BLUE, BLUE, BLUE, RED)]), out))
    expect([gif.width, gif.height]).toEqual([2, 2])
    expect(gif.frames.map((f) => f.delay)).toEqual([50, 80])
    expect([...gif.frames[0].rgba.slice(0, 4)]).toEqual(RED)
    expect([...gif.frames[1].rgba.slice(0, 4)]).toEqual(BLUE)
    expect([...gif.frames[1].rgba.slice(12)]).toEqual(RED)
  })

  it('o que era transparente continua transparente em todos os quadros', async () => {
    const gif = decodeGif(await cropGif(source([frame(50, HOLE, RED, RED, RED), frame(50, HOLE, BLUE, BLUE, BLUE)]), out))
    expect(gif.frames.map((f) => [f.rgba[3], f.rgba[7]])).toEqual([
      [0, 255],
      [0, 255]
    ])
  })

  it('GIF com repetição finita continua animado usando reset antes da segunda passada', async () => {
    const frames = [frame(50, RED, RED, RED, RED), frame(80, BLUE, BLUE, BLUE, RED)]
    let at = 0
    const finite: FrameSource = {
      count: frames.length,
      pixels: () => frames[at].pixels,
      durationMs: () => frames[at].delay,
      // Como o SkAnimatedImage de um GIF que toca 1 vez: depois do último quadro, trava nele.
      next: () => {
        if (at < frames.length - 1) at++
      },
      reset: () => {
        at = 0
      }
    }
    const gif = decodeGif(await cropGif(finite, out))
    expect(gif.frames.map((f) => f.delay)).toEqual([50, 80])
    expect([...gif.frames[0].rgba.slice(0, 4)]).toEqual(RED)
    expect([...gif.frames[1].rgba.slice(0, 4)]).toEqual(BLUE)
  })

  it('recusa GIF com quadros demais ou sem quadros', async () => {
    const many = source(Array.from({ length: MAX_GIF_FRAMES + 1 }, () => frame(20, RED, RED, RED, RED)))
    await expect(cropGif(many, out)).rejects.toThrow('Esse GIF tem quadros demais (o máximo é 300).')
    await expect(cropGif({ ...source([]), count: 0 }, out)).rejects.toThrow('Não foi possível ler os quadros desse GIF.')
  })

  it('GIF real com fundo parado não infla ao ser reescrito', async () => {
    const original = readFileSync(join(__dirname, 'fixtures', 'quadrado-andando.gif'))
    const gif = decodeGif(new Uint8Array(original))
    const frames = gif.frames.map((f) => ({ pixels: new Uint8Array(f.rgba), delay: f.delay }))
    const bytes = await cropGif(source(frames), { width: gif.width, height: gif.height })
    expect(bytes.length).toBeLessThan(original.length * 1.25)
    const again = decodeGif(bytes)
    expect(again.frames.map((f) => f.delay)).toEqual(gif.frames.map((f) => f.delay))
    // A paleta é uma só para a animação: cada cor fica muito perto da original.
    const [a, b] = [again.frames[20].rgba, gif.frames[20].rgba]
    const drift = a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length
    expect(drift).toBeLessThan(4)
  })
})
