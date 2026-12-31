import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ORIGINAL, type EditState } from './editState'
import type { TextLayer } from './layers'
import { paintStage } from './renderScene'

interface Call {
  op: string
  args: unknown[]
}

/** Canvas que só anota as chamadas; a letra mede 60 px no corpo 100. */
function fakeCanvas(): { calls: Call[]; canvas: HTMLCanvasElement } {
  const calls: Call[] = []
  const ctx = new Proxy({ measureText: (t: string) => ({ width: t.length * 60 }) } as Record<string, unknown>, {
    get: (own, op: string) => own[op] ?? ((...args: unknown[]) => void calls.push({ op, args })),
    set: (own, key: string, value) => {
      own[key] = value
      return true
    }
  })
  const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement
  ctx.canvas = canvas
  return { calls, canvas }
}

const natural = { width: 400, height: 200 }
const viewport = { image: natural, view: { x: 0, y: 0, w: 400, h: 200 }, stage: { width: 200, height: 100 } }
const text: TextLayer = { kind: 'text', id: 'a', text: 'oi', color: '#eab308', filled: true, x: 0.5, y: 0.5, size: 0.1, angle: 1 }

function paint(state: EditState): Call[] {
  const { calls, canvas } = fakeCanvas()
  paintStage(canvas, { preview: 'foto' as never, natural }, state, viewport, 2)
  expect([canvas.width, canvas.height]).toEqual([400, 200])
  return calls
}
const named = (calls: Call[], op: string): unknown[][] => calls.filter((c) => c.op === op).map((c) => c.args)

describe('desenho da foto editada', () => {
  beforeAll(() => {
    vi.stubGlobal('document', { createElement: () => fakeCanvas().canvas })
    vi.stubGlobal('Path2D', class { constructor(readonly d: string) {} })
  })
  afterAll(() => vi.unstubAllGlobals())
  beforeEach(() => vi.clearAllMocks())

  it('gira e espelha em volta do centro, na densidade da tela', () => {
    const calls = paint({ ...ORIGINAL, turns: 2, flip: true })
    expect(named(calls, 'setTransform').at(-1)).toEqual([1, 0, 0, 1, -0, -0])
    expect(named(calls, 'rotate')).toEqual([[Math.PI]])
    expect(named(calls, 'scale')).toEqual([[-1, 1]])
    expect(named(calls, 'drawImage')).toEqual([['foto', -200, -100, 400, 200]])
  })

  it('as camadas entram na ordem em que foram postas', () => {
    const picture = { width: 20, height: 10 } as ImageBitmap
    const calls = paint({
      ...ORIGINAL,
      layers: [
        { kind: 'stroke', color: '#000000', width: 0.01, points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
        text,
        { kind: 'picture', id: 'b', picture, aspect: 2, label: 'gato', x: 0.5, y: 0.5, size: 0.25, angle: 0 }
      ]
    })
    const order = calls.map((c) => c.op).filter((op) => ['stroke', 'fillText', 'drawImage'].includes(op))
    expect(order).toEqual(['drawImage', 'stroke', 'fillText', 'drawImage'])
    expect(named(calls, 'stroke')[0][0]).toMatchObject({ d: 'M0 0 L400 200' })
    expect(named(calls, 'drawImage')[1]).toEqual([picture, -50, -25, 100, 50])
  })

  it('texto com fundo ganha a caixa; sem fundo, só a letra; cada linha no seu lugar', () => {
    // Letra de 40 px: "oi" mede 48, mais a folga dos lados.
    const [box] = named(paint({ ...ORIGINAL, layers: [text] }), 'roundRect')
    expect(box.slice(0, 4)).toEqual([-42, -33, 84, 66])
    const calls = paint({ ...ORIGINAL, layers: [{ ...text, filled: false, text: 'a\nb' }] })
    expect(named(calls, 'roundRect')).toEqual([])
    expect(named(calls, 'fillText')).toEqual([['a', 0, -25], ['b', 0, 25]])
  })

  it('sem canvas disponível não quebra', () => {
    const canvas = { getContext: () => null } as unknown as HTMLCanvasElement
    expect(() => paintStage(canvas, { preview: 'foto' as never, natural }, ORIGINAL, viewport, 1)).not.toThrow()
  })
})
