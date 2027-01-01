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

  it('o texto gira em volta do centro, com a caixa de fundo embaixo da letra legível', () => {
    const text = { kind: 'text', id: 'a', text: 'oi', color: '#eab308', filled: true, x: 0.5, y: 0.5, size: 0.1, angle: Math.PI / 2 } as const
    const calls = draw({ ...ORIGINAL, layers: [text] }).slice(-6)
    expect(calls.map((c) => c.op)).toEqual(['save', 'translate', 'rotate', 'drawRRect', 'paragraph', 'restore'])
    expect(calls[1]).toMatchObject({ x: 200, y: 100 })
    expect(calls[2]).toMatchObject({ degrees: 90 })
    expect(calls[4]).toMatchObject({ text: 'oi', style: { fontSize: 40, color: new Float32Array([0, 0, 0, 1]) } })
    const plain = draw({ ...ORIGINAL, layers: [{ ...text, filled: false }] })
    expect(plain.some((c) => c.op === 'drawRRect')).toBe(false)
    expect((plain.at(-2) as { style?: { shadows?: unknown[] } }).style?.shadows).toHaveLength(1)
  })

  it('a figurinha entra na proporção dela, em volta do centro', () => {
    const picture = { width: () => 20, height: () => 10 } as never
    const calls = draw({ ...ORIGINAL, layers: [{ kind: 'picture', id: 'a', picture, aspect: 2, label: 'gato', x: 0.5, y: 0.5, size: 0.25, angle: 0 }] })
    expect(calls.at(-2)).toMatchObject({ op: 'drawImage', from: { width: 20, height: 10 }, to: { x: -50, y: -25, width: 100, height: 50 } })
  })
})
