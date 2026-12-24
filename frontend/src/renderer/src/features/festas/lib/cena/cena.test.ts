import { describe, expect, it, vi } from 'vitest'
import { fakeCtx } from '../../../profile/lib/effects/fakeCtx'
import { countdownAt, createAnoNovo, flashAt, yearBox } from './anoNovo'
import { isTall, onScreen } from './enquadre'
import {
  burst,
  burstVectors,
  createSky,
  launch,
  sparkAlpha,
  starOutline,
  stepSky,
  type BurstKind
} from './fogos'
import { createLaco } from './laco'
import { createNatal, lightAt, sleighAt, SLEIGH_FROM, SLEIGH_TO } from './natal'
import { alongStroke, numberPoints, NUMBER_ASPECT } from './numero'
import type { Fase, Roteiro } from './roteiro'
import type { CenaCtx } from './types'

/** Um "aleatório" determinístico. */
const lcg =
  (seed = 1) =>
  (): number =>
    (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
const W = 1280
const H = 800
const star = (): { x: number; y: number } => ({ x: 650, y: 400 })
const sea = (): { left: number; right: number; y: number } => ({ left: 100, right: 800, y: 640 })

/** Roda o roteiro de `from` a `to` e desenha o último quadro. */
function run(r: Roteiro, from: number, to: number): ReturnType<typeof fakeCtx> {
  for (let t = from; t <= to; t += 1 / 60) r.step(t, 1 / 60)
  const ctx = fakeCtx()
  r.draw(ctx as unknown as CenaCtx)
  return ctx
}

describe('fogos', () => {
  it('o foguete sobe até o ponto pedido, estoura ali e as faíscas somem', () => {
    const sky = createSky(W, H)
    const onBurst = vi.fn()
    sky.onBurst = onBurst
    launch(sky, { x: 320, y: 200, kind: 'peonia', colors: ['#ff0000'] }, lcg())
    for (let i = 0; i < 90 && sky.rockets.length > 0; i++) stepSky(sky, 1 / 60, lcg(i + 1))
    expect(onBurst).toHaveBeenCalledWith(0.25)
    const near = sky.sparks.filter((p) => Math.hypot(p.x - 320, p.y - 200) < 30)
    expect(near.length).toBeGreaterThan(100)
    for (let i = 0; i < 300; i++) stepSky(sky, 1 / 60, lcg(i + 1))
    expect(sky.sparks).toEqual([])
    expect(sky.glows).toEqual([])
  })

  it('o céu cheio não passa do limite', () => {
    const sky = createSky(W, H, 200)
    for (let i = 0; i < 10; i++) burst(sky, 100, 100, 'peonia', ['#ffffff'], 1, lcg(i + 1))
    expect(sky.sparks).toHaveLength(200)
  })

  it('cada tipo tem a sua forma, com a força de cada faísca perto de 1', () => {
    for (const kind of [
      'peonia',
      'anel',
      'salgueiro',
      'palmeira',
      'estrela'
    ] satisfies BurstKind[]) {
      const all = burstVectors(kind, lcg())
      expect(all.length).toBeGreaterThan(10)
      expect(Math.max(...all.map((v) => Math.hypot(v.x, v.y)))).toBeLessThanOrEqual(1.13)
    }
    const top = starOutline(50).reduce((a, b) => (b.y < a.y ? b : a))
    expect(top.x).toBeCloseTo(0)
  })

  it('a faísca apaga no fim da vida', () => {
    const p = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      life: 1,
      size: 1,
      color: '#fff',
      drag: 0,
      gravity: 0,
      tail: 0,
      twinkle: false
    }
    expect(sparkAlpha(p)).toBe(1)
    expect(sparkAlpha({ ...p, age: 0.9 })).toBeLessThan(0.2)
    expect(sparkAlpha({ ...p, age: 1 })).toBe(0)
    expect(sparkAlpha({ ...p, age: 0.8, twinkle: true })).toBeLessThanOrEqual(
      sparkAlpha({ ...p, age: 0.8 })
    )
  })
})

describe('o ano escrito com faíscas', () => {
  it('os pontos seguem o traço a passos iguais, da primeira à última ponta', () => {
    const line = alongStroke(
      [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 2, y: 2 }
      ],
      5
    )
    expect(line).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 2, y: 2 }
    ])
  })

  it('"2027" sai centrado, com quatro algarismos lado a lado', () => {
    const digits = numberPoints('2027', 60, () => 0.5)
    expect(digits.map((d) => d.length)).toEqual([60, 60, 60, 60])
    const xs = digits.flat().map((p) => p.x)
    expect(Math.min(...xs)).toBeCloseTo(-NUMBER_ASPECT / 2, 1)
    expect(Math.max(...xs)).toBeCloseTo(NUMBER_ASPECT / 2, 1)
    for (let i = 1; i < 4; i++) {
      expect(Math.min(...digits[i].map((p) => p.x))).toBeGreaterThan(
        Math.max(...digits[i - 1].map((p) => p.x))
      )
    }
  })

  it('cabe na janela larga e na do celular', () => {
    for (const [w, h] of [
      [1280, 800],
      [360, 740],
      [2560, 1080]
    ]) {
      const box = yearBox(w, h)
      expect(box.height * NUMBER_ASPECT).toBeLessThanOrEqual(w * 0.81)
      expect(box.y - box.height / 2).toBeGreaterThan(0)
    }
  })
})

describe('a noite de Natal', () => {
  it('o trenó cruza a janela inteira e a vila acende atrás dele', () => {
    expect(sleighAt(SLEIGH_FROM).visible).toBe(false)
    expect(sleighAt(SLEIGH_FROM + 0.1).x).toBeLessThan(-0.2)
    expect(sleighAt(SLEIGH_TO - 0.05).x).toBeGreaterThan(1.2)
    expect(lightAt(0)).toBe(0)
    let before = 0
    for (let t = SLEIGH_FROM; t < SLEIGH_TO; t += 0.2) {
      expect(lightAt(t)).toBeGreaterThanOrEqual(before)
      expect(sleighAt(t).y).toBeGreaterThan(0.08)
      expect(sleighAt(t).y).toBeLessThan(0.45)
      before = lightAt(t)
    }
    // Apagado o trenó, a vila fica toda acesa (a borda da luz passou do fim).
    expect(lightAt(SLEIGH_TO)).toBeGreaterThanOrEqual(1.14)
  })

  it('a estrela da árvore estoura uma vez, quando a luz chega nela', () => {
    const onBurst = vi.fn()
    const r = createNatal({ w: W, h: H, rand: lcg(), star, onBurst })
    run(r, 0, 3)
    expect(onBurst).not.toHaveBeenCalled()
    run(r, 3, 5)
    // Os dois estouros da estrela saem do lugar dela.
    expect(onBurst.mock.calls).toEqual([[650 / W], [650 / W]])
  })

  it('abertura, letreiro, mensagem; e o desenho nunca leva número inválido', () => {
    const r = createNatal({ w: W, h: H, rand: lcg(), star })
    expect([0, 7.5, 10].map((t) => r.faseAt(t))).toEqual(['abertura', 'titulo', 'mensagem'])
    const ctx = run(r, 0, 16)
    expect(ctx.bad).toEqual([])
    expect(ctx.calls).toContain('stroke')
    r.resize(390, 844)
    r.tap(100, 100)
    expect(run(r, 16, 19).bad).toEqual([])
  })
})

describe('a virada do ano', () => {
  it('conta de 10 a 1 e some no zero', () => {
    expect([-10, -9.01, -9, -0.4, 0].map(countdownAt)).toEqual([10, 10, 9, 1, null])
  })

  it('o clarão é do zero e passa rápido', () => {
    expect([flashAt(-1), flashAt(0), flashAt(1)]).toEqual([0, 1, 0])
  })

  it('na contagem o céu espera; no zero os fogos sobem', () => {
    const onBurst = vi.fn()
    const r = createAnoNovo({ w: W, h: H, rand: lcg(), year: '2027', sea, onBurst })
    run(r, -10, 0)
    expect(onBurst).not.toHaveBeenCalled()
    run(r, 0, 2.5)
    expect(onBurst.mock.calls.length).toBeGreaterThanOrEqual(10)
  })

  it('o ano aparece e cai antes do letreiro; o desenho nunca leva número inválido', () => {
    const r = createAnoNovo({ w: W, h: H, rand: lcg(), year: '2027', sea })
    expect([-3, 1, 9.5, 12].map((t) => r.faseAt(t))).toEqual([
      'contagem',
      'abertura',
      'titulo',
      'mensagem'
    ])
    for (const [from, to] of [
      [-1, 0.2],
      [0.2, 4],
      [4, 9],
      [9, 16]
    ])
      expect(run(r, from, to).bad).toEqual([])
    r.resize(390, 844)
    r.tap(100, 100)
    expect(run(r, 16, 18).bad).toEqual([])
  })
})

describe('o enquadramento', () => {
  it('a ilustração cobre a janela encostada embaixo e centrada', () => {
    const art = { w: 1920, h: 1080 }
    expect(onScreen(art, { w: 960, h: 540 }, 0.5, 0.5)).toEqual({ x: 480, y: 270 })
    // Janela mais alta: corta dos lados. Mais larga: corta em cima.
    expect(onScreen(art, { w: 540, h: 1080 }, 0.5, 1)).toEqual({ x: 270, y: 1080 })
    expect(onScreen(art, { w: 1920, h: 540 }, 0, 1)).toEqual({ x: 0, y: 540 })
    expect(isTall({ w: 390, h: 844 })).toBe(true)
    expect(isTall({ w: 1280, h: 800 })).toBe(false)
  })
})

describe('o laço', () => {
  function setup(countdown: number): {
    at: (ms: number) => void
    steps: number[]
    fases: Fase[]
    laco: ReturnType<typeof createLaco>
  } {
    let clock = 0
    let cb: (() => void) | null = null
    const steps: number[] = []
    const fases: Fase[] = []
    const roteiro: Roteiro = {
      step: (t) => void steps.push(t),
      draw: () => {},
      resize: () => {},
      tap: () => {},
      faseAt: (t) => (t < 0 ? 'contagem' : 'abertura')
    }
    const laco = createLaco({
      roteiro,
      countdown,
      render: (draw) => draw(fakeCtx() as unknown as CenaCtx),
      onFase: (f) => void fases.push(f),
      now: () => clock,
      raf: (fn) => ((cb = fn), 1),
      caf: () => (cb = null)
    })
    return {
      laco,
      steps,
      fases,
      at: (ms) => {
        clock = ms
        const fn = cb
        cb = null
        fn?.()
      }
    }
  }

  it('fora da contagem, pausado não anda e a volta não dá salto', () => {
    const { laco, at } = setup(0)
    laco.play()
    at(0)
    at(40)
    laco.pause()
    at(9000)
    expect(laco.time()).toBeCloseTo(0.04)
    laco.play()
    at(9000)
    at(9030)
    expect(laco.time()).toBeCloseTo(0.07)
  })

  it('a contagem segue o relógio e para no zero antes de seguir', () => {
    const { laco, at, fases } = setup(10)
    laco.play()
    at(0)
    at(4000)
    expect(laco.time()).toBeCloseTo(-6)
    at(10_500)
    expect(laco.time()).toBe(0)
    at(10_530)
    expect(laco.time()).toBeCloseTo(0.03)
    expect(fases).toEqual(['contagem', 'abertura'])
  })
})
