import { createRecordingCanvas, type CanvasCall } from '../../../../tests/mocks/skia'
import { planOutput } from './encodePlan'
import { ORIGINAL, type EditState } from './editState'
import { renderScene } from './renderScene'

const natural = { width: 400, height: 200 }

function draw(state: EditState, maxSide?: number): CanvasCall[] {
  const canvas = createRecordingCanvas()
  renderScene(canvas as never, 'foto' as never, natural, planOutput(natural, state, maxSide), state)
  return canvas.calls
}

describe('renderScene', () => {
  it('recorta, gira e espelha em volta do centro', () => {
    const state = { ...ORIGINAL, turns: 1, flip: true, crop: { x: 0.5, y: 0.5, w: 0.5, h: 0.5 } }
    expect(draw(state)).toEqual([
      { op: 'scale', x: 1, y: 1 },
      { op: 'translate', x: -100, y: -200 },
      { op: 'save' },
      { op: 'translate', x: 100, y: 200 },
      { op: 'rotate', degrees: 90 },
      { op: 'scale', x: -1, y: 1 },
      expect.objectContaining({ op: 'drawImage', to: { x: -200, y: -100, width: 400, height: 200 }, mipmap: 0 }),
      { op: 'restore' }
    ])
  })

  it('reduzindo, usa as cópias menores para não serrilhar', () => {
    expect(draw(ORIGINAL, 100)).toContainEqual(expect.objectContaining({ op: 'drawImage', mipmap: 2 }))
  })

  it('o risco vai por cima, em pixels da imagem', () => {
    const points = [{ x: 0, y: 0 }, { x: 1, y: 1 }]
    const last = draw({ ...ORIGINAL, layers: [{ kind: 'stroke', color: '#ff0000', width: 0.01, points }] }).at(-1)
    expect(last).toMatchObject({ op: 'drawPath', path: { svg: 'M0 0 L400 200' }, paint: { strokeWidth: 4, color: [1, 0, 0, 1], cap: 1 } })
  })

  it('traço sem ponto não desenha nada', () => {
    expect(draw({ ...ORIGINAL, layers: [{ kind: 'stroke', color: '#fff', width: 0.01, points: [] }] }).at(-1)).toEqual({ op: 'restore' })
  })
})
