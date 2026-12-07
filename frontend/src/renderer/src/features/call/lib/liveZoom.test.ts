import { describe, expect, it } from 'vitest'
import { liveZoomClass, liveZoomEnabled } from './liveZoom'

describe('liveZoomEnabled', () => {
  const base = { mode: 'always' as const, inFullscreen: false, hasVideo: true, drawing: false }

  it('live de outra pessoa em foco: zoom ligado', () => {
    expect(liveZoomEnabled(base)).toBe(true)
  })

  it('minha própria tela (off) nunca tem zoom', () => {
    expect(liveZoomEnabled({ ...base, mode: 'off' })).toBe(false)
    expect(liveZoomEnabled({ ...base, mode: 'off', inFullscreen: true })).toBe(false)
  })

  it('no mosaico, só em tela cheia (fora dela o clique abre o foco)', () => {
    expect(liveZoomEnabled({ ...base, mode: 'fullscreen' })).toBe(false)
    expect(liveZoomEnabled({ ...base, mode: 'fullscreen', inFullscreen: true })).toBe(true)
  })

  it('sem vídeo (card "Assistir") não tem zoom', () => {
    expect(liveZoomEnabled({ ...base, hasVideo: false })).toBe(false)
  })

  it('desenhando, o zoom desliga (o traço é medido na imagem inteira)', () => {
    expect(liveZoomEnabled({ ...base, drawing: true })).toBe(false)
  })
})

describe('liveZoomClass', () => {
  it('desligado não mexe no tile', () => {
    expect(liveZoomClass(false, false, false)).toBe('')
  })

  it('ligado segura a pinça e a rolagem do toque no tile', () => {
    expect(liveZoomClass(true, false, false)).toContain('touch-none')
  })

  it('cursor de mão só com a imagem ampliada; fechada durante o arraste', () => {
    expect(liveZoomClass(true, false, false)).not.toContain('cursor-grab')
    expect(liveZoomClass(true, true, false)).toContain('cursor-grab')
    expect(liveZoomClass(true, true, true)).toContain('cursor-grabbing')
  })
})
