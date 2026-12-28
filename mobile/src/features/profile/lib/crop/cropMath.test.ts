import { coversWhole, cropFrame, gestureView, gifOutput, imagePlacement, MAX_GIF_PIXELS, MAX_ZOOM, readTouches, sourceRect, WHOLE_VIEW, zoomTo } from './cropMath'

const wide = { width: 1000, height: 500 }
const frame = { width: 200, height: 200 }
const at = (x: number, y: number) => ({ pageX: x, pageY: y })

describe('cropFrame', () => {
  it('cabe na largura, na proporção da saída, e o avatar não passa de 300 de altura', () => {
    expect(cropFrame('banner', 340)).toEqual({ width: 340, height: 120 })
    expect(cropFrame('avatar', 280)).toEqual({ width: 280, height: 280 })
    expect(cropFrame('avatar', 700)).toEqual({ width: 300, height: 300 })
  })
})

describe('recorte', () => {
  it('sem mexer, corta o meio da imagem', () => {
    expect(sourceRect(wide, frame, WHOLE_VIEW)).toEqual({ sx: 250, sy: 0, sw: 500, sh: 500 })
    expect(imagePlacement(wide, frame, WHOLE_VIEW)).toEqual({ width: 400, height: 200, left: -100, top: 0 })
  })

  it('arrastar além da borda não deixa área vazia', () => {
    const view = gestureView(wide, frame, { touches: readTouches([at(0, 0)]), view: WHOLE_VIEW }, readTouches([at(900, 900)]))
    expect(view.offset).toEqual({ x: 100, y: 0 })
    expect(sourceRect(wide, frame, view).sx).toBe(0)
  })

  it('afastar dois dedos amplia, até o limite', () => {
    const grip = { touches: readTouches([at(90, 100), at(110, 100)]), view: WHOLE_VIEW }
    expect(gestureView(wide, frame, grip, readTouches([at(80, 100), at(120, 100)])).zoom).toBe(2)
    expect(gestureView(wide, frame, grip, readTouches([at(0, 100), at(400, 100)])).zoom).toBe(MAX_ZOOM)
  })

  it('a régua amplia sem tirar do lugar o que está no meio', () => {
    const view = zoomTo(wide, frame, { zoom: 1, offset: { x: 40, y: 0 } }, 2)
    expect(view).toEqual({ zoom: 2, offset: { x: 80, y: 0 } })
  })

  it('sabe quando o recorte pega a imagem inteira', () => {
    const square = { width: 300, height: 300 }
    expect(coversWhole(sourceRect(square, frame, WHOLE_VIEW), square)).toBe(true)
    expect(coversWhole(sourceRect(wide, frame, WHOLE_VIEW), wide)).toBe(false)
  })
})

describe('gifOutput', () => {
  const out = { width: 512, height: 512 }

  it('não amplia o original', () => {
    expect(gifOutput({ sw: 200, sh: 200 }, out, 10)).toEqual({ width: 200, height: 200 })
    expect(gifOutput({ sw: 2000, sh: 2000 }, out, 1)).toEqual(out)
  })

  it('GIF longo sai menor para o aparelho dar conta', () => {
    const { width, height } = gifOutput({ sw: 1000, sh: 1000 }, out, 200)
    expect(width).toBeLessThan(512)
    expect(width * height * 200).toBeLessThanOrEqual(MAX_GIF_PIXELS * 1.02)
  })
})
