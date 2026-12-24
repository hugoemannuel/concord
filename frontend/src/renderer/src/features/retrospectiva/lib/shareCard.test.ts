import { describe, expect, it } from 'vitest'
import { MUITO, ONTEM } from './fakeStories'
import { CARD_HEIGHT, CARD_WIDTH, drawShareCard, fitLines, type CardImages } from './shareCard'

/** Um contexto de mentira: guarda os textos e as imagens; cada letra mede meia altura da fonte. */
function fakeContext(): { ctx: CanvasRenderingContext2D; texts: string[]; images: unknown[] } {
  const texts: string[] = []
  const images: unknown[] = []
  const state: Record<string, unknown> = {
    font: '10px x',
    measureText: (t: string) => ({ width: (t.length * Number(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1])) / 2 }),
    fillText: (t: string) => texts.push(t),
    drawImage: (img: unknown) => images.push(img)
  }
  const ctx = new Proxy(state, { get: (s, k: string) => (k in s ? s[k] : () => undefined) })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, images }
}

const image = { width: 700, height: 600 } as unknown as CanvasImageSource & { width: number; height: number }
const images = (avatar: CardImages['avatar']): CardImages => ({ art: image, logo: image, avatar })

describe('drawShareCard', () => {
  it('é um story em pé de 1080 por 1920', () => expect([CARD_WIDTH, CARD_HEIGHT]).toEqual([1080, 1920]))

  it('leva o título, os números, o nome da pessoa e a marca', () => {
    const { ctx, texts } = fakeContext()
    drawShareCard(ctx, MUITO, images(null))
    const all = texts.join(' ')
    for (const t of ['Residência', '1.284', '212h', 'Marina Duarte', 'Salinha', 'Top 3% em call']) expect(all).toContain(t)
    expect(all).not.toContain('Caio')
    expect(texts).toContain('M') // sem foto, a inicial
  })

  it('com foto, desenha a foto no lugar da inicial', () => {
    const { ctx, texts, images: drawn } = fakeContext()
    drawShareCard(ctx, ONTEM, images(image))
    expect(texts).not.toContain('L')
    expect(drawn).toHaveLength(3)
  })
})

describe('fitLines', () => {
  it('quebra e diminui até caber', () => {
    const { ctx } = fakeContext()
    const { lines, size } = fitLines(ctx, 'Tagarela de carteirinha', { font: 'x', max: 100, min: 40, width: 500, rows: 2 })
    expect(lines).toEqual(['Tagarela de', 'carteirinha'])
    expect(size).toBeLessThanOrEqual(91)
  })
})
