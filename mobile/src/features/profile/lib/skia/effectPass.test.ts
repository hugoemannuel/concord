import { BlendMode } from '@shopify/react-native-skia'
import { createRecordingCanvas, type PaintSnapshot } from '../../../../../tests/mocks/skia'
import type { FxLook } from '../effectLook'
import { paintEffect, tintColors } from './effectPass'

const LOOK: FxLook = { size: 1, flow: null, direction: 'default', opacity: 1, palette: 'single', color2: '#0000ff', area: 'full', glow: 0 }

function opsOf(look: Partial<FxLook>) {
  const canvas = createRecordingCanvas()
  paintEffect(canvas as never, { look: { ...LOOK, ...look }, color: '#ff0000', width: 100, height: 60, t: 0 }, (ctx) => ctx.fillRect(0, 0, 5, 5))
  return canvas.calls
}
const names = (look: Partial<FxLook>) => opsOf(look).map((c) => c.op)

describe('mistura de cor', () => {
  it('cor única não pinta; duas cores vão de uma à outra; o arco-íris anda com o tempo', () => {
    expect(tintColors('single', '#ff0000', '#0000ff', 0)).toEqual([])
    expect(tintColors('duo', '#ff0000', '#0000ff', 0)).toEqual(['#ff0000', '#0000ff'])
    const at0 = tintColors('rainbow', '#ff0000', '#0000ff', 0)
    expect(at0).toHaveLength(7)
    expect(at0[0]).toMatch(/^#[0-9a-f]{6}$/)
    expect(tintColors('rainbow', '#ff0000', '#0000ff', 1)).not.toEqual(at0)
  })
})

describe('paintEffect', () => {
  it('sem ajuste, a cena desenha direto, sem camada nenhuma a mais', () => {
    expect(names({})).toEqual(['drawRect'])
  })

  it('duas cores: a pintura cai só no que a cena desenhou', () => {
    const calls = opsOf({ palette: 'duo' })
    expect(calls.map((c) => c.op)).toEqual(['saveLayer', 'drawRect', 'drawRect', 'restore'])
    expect((calls[2].paint as PaintSnapshot).blendMode).toBe(BlendMode.SrcATop)
  })

  it('brilho: o quadro e, por cima, ele mesmo desfocado', () => {
    expect(names({ glow: 0.5 })).toEqual(['drawPicture', 'saveLayer', 'drawPicture', 'restore'])
  })

  it('só o banner: a base some aos poucos', () => {
    const calls = opsOf({ area: 'banner' })
    expect(calls.map((c) => c.op)).toEqual(['saveLayer', 'drawRect', 'drawRect', 'restore'])
    expect((calls[2].paint as PaintSnapshot).blendMode).toBe(BlendMode.DstIn)
  })
})
