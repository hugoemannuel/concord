import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const som = vi.hoisted(() => ({ music: vi.fn(), burst: vi.fn(), tick: vi.fn(), stop: vi.fn() }))
vi.mock('./festaSom', () => ({ createFestaSom: () => som }))

import { fakeCtx } from '../../profile/lib/effects/fakeCtx'
import type { Fase } from '../lib/cena/roteiro'
import { createPalco, soundCues, type Palco } from './palco'

let clock = 0
let frame: (() => void) | null = null
let ctx: ReturnType<typeof fakeCtx>

/** Um elemento com tamanho e estilo, o bastante para a cena. */
function element(width: number, height: number): HTMLElement & { vars: Record<string, string> } {
  const vars: Record<string, string> = {}
  return {
    vars,
    clientWidth: width,
    clientHeight: height,
    offsetWidth: width,
    offsetHeight: height,
    style: { setProperty: (k: string, v: string) => (vars[k] = v) },
    getBoundingClientRect: () => ({ left: 0, top: 32 }),
    getContext: () => ctx
  } as never
}

/** Roda a cena por `seconds`, a 60 quadros por segundo. */
function run(seconds: number): void {
  for (const end = clock + seconds * 1000; clock < end;) {
    clock += 1000 / 60
    const fn = frame
    frame = null
    fn?.()
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  clock = 0
  frame = null
  ctx = fakeCtx()
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.stubGlobal('window', { devicePixelRatio: 2 })
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => ((frame = cb), 1))
  vi.stubGlobal('cancelAnimationFrame', () => (frame = null))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = (): void => {}
      disconnect = (): void => {}
    }
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

interface Mounted {
  palco: Palco
  area: ReturnType<typeof element>
  canvas: HTMLCanvasElement
  sleigh: HTMLElement
  fases: Fase[]
  counts: (number | null)[]
  onTall: ReturnType<typeof vi.fn>
}

function mount(kind: 'natal' | 'ano_novo', countdown = 0, size = { w: 1280, h: 800 }): Mounted {
  const area = element(size.w, size.h)
  const canvas = element(0, 0) as unknown as HTMLCanvasElement
  const sleigh = element(400, 140)
  const fases: Fase[] = []
  const counts: (number | null)[] = []
  const onTall = vi.fn()
  const palco = createPalco({
    kind,
    countdown,
    year: '2027',
    area,
    canvas,
    sleigh,
    onTall,
    onFase: (f) => fases.push(f),
    onCount: (c) => counts.push(c)
  }) as Palco
  return { palco, area, canvas, sleigh, fases, counts, onTall }
}

describe('a festa em cena', () => {
  it('Natal: o trenó cruza, a vila acende, a música começa e as fases vêm na ordem', () => {
    const { palco, area, sleigh, canvas, fases, onTall } = mount('natal')
    palco.play()
    run(1)
    expect(som.music).toHaveBeenCalledTimes(1)
    expect(area.vars['--luz']).toBe('0.00%')
    expect(sleigh.style.visibility).toBe('hidden')
    run(3)
    expect(sleigh.style.visibility).toBe('visible')
    expect(parseFloat(area.vars['--luz'])).toBeGreaterThan(30)
    run(7)
    expect(sleigh.style.visibility).toBe('hidden')
    expect(parseFloat(area.vars['--luz'])).toBeGreaterThan(110)
    expect(fases).toEqual(['abertura', 'titulo', 'mensagem'])
    expect(som.burst).toHaveBeenCalled()
    // O canvas acompanha a tela de alta definição, com limite.
    expect(canvas.width).toBe(1920)
    expect(onTall).toHaveBeenCalledWith(false)
    expect(ctx.bad).toEqual([])
  })

  it('a virada: um tique por número e a música só no zero', () => {
    const { palco, counts, fases } = mount('ano_novo', 3)
    palco.play()
    run(2.9)
    expect(som.tick).toHaveBeenCalledTimes(3)
    expect(som.music).not.toHaveBeenCalled()
    run(1)
    expect(counts).toEqual([2, 1, null])
    expect(som.music).toHaveBeenCalledTimes(1)
    expect(fases).toEqual(['contagem', 'abertura'])
  })

  it('parar cala tudo e o tempo não anda mais; clicar no céu solta um fogo', () => {
    const { palco } = mount('natal', 0, { w: 390, h: 844 })
    palco.play()
    run(0.5)
    palco.tap(100, 200)
    run(1.6)
    expect(som.burst).toHaveBeenCalledTimes(1)
    palco.stop()
    expect(som.stop).toHaveBeenCalledTimes(1)
    expect(frame).toBeNull()
  })

  it('sem canvas não há cena', () => {
    const none = {
      kind: 'natal',
      countdown: 0,
      year: '2027',
      sleigh: null,
      onFase: vi.fn(),
      onCount: vi.fn(),
      onTall: vi.fn()
    } as const
    expect(createPalco({ ...none, area: null, canvas: null })).toBeNull()
  })
})

describe('os sons com hora marcada', () => {
  it('cada número toca uma vez, mesmo com muitos quadros nele', () => {
    const cues = soundCues(som)
    for (const [t, count] of [
      [-2, 2],
      [-1.5, 2],
      [-1, 1],
      [0, null],
      [1, null]
    ] as const)
      cues(t, count)
    expect(som.tick).toHaveBeenCalledTimes(2)
    expect(som.music).toHaveBeenCalledTimes(1)
  })
})
