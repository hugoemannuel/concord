import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeCtx } from './fakeCanvas'
import { makeCells } from './geodeCells'
import { makeCrackNet } from './geodeCracks'
import { geodeScene } from './geodeScene'
import { wedgeCells } from './geodeShatter'
import { geodeLabelHalf, geodeStage } from './geodeStage'
import { GEODE_IMPACT_MS, GEODE_MS, GEODE_TITLE_MS } from './geodeTimeline'
import { levelUpEffects, MAX_PARTICLES } from './levels'
import { buildScene, IMPACT_MS, type SceneInput } from './milestoneScenes'
import { rng } from './sceneKit'
import { sceneLayout, screenSceneFor } from './screenScene'

const SCREENS = [
  [360, 740],
  [360, 640],
  [768, 1024],
  [800, 400],
  [1280, 720],
  [1920, 1080],
  [2560, 1080],
  [2560, 1440]
]

const input = (w: number, h: number, budget = 60): SceneInput => ({
  ...sceneLayout(w, h),
  level: 50,
  color: '#c084fc',
  accent: '#7e22ce',
  colors: ['#c084fc', '#ffffff', '#7e22ce'],
  budget,
  power: 0.5,
  durationMs: GEODE_MS
})

/** O canvas escondido dos pré-desenhos, do número e do vidro (null: sem contexto 2D). */
function stubSprites(sprite: CanvasRenderingContext2D | null): void {
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => sprite })
  })
}

const FRAMES = [
  0, 200, 450, 650, 800, 950, 1100, 1300, 1450, 1500, 1600, 1800, 1950, 2080, 2200, 2300, 2350,
  2360, 2500, 2700, 2900, 3100, 3150, 3250, 3400, 3500, 3660, 3680, 3900, 4200, 4600, 4899
]

describe('cena do marco 50: ritmo e título', () => {
  it('impacto, título e duração vêm da linha do tempo do geodo', () => {
    const scene = screenSceneFor(50, 49)!
    expect(scene.kind).toBe('crystals')
    expect(scene.impactMs).toBe(GEODE_IMPACT_MS)
    expect(IMPACT_MS.crystals).toBe(GEODE_IMPACT_MS)
    expect(scene.titleAt).toBe(GEODE_TITLE_MS)
    expect(scene.durationMs).toBe(GEODE_MS)
    expect(scene.durationMs - scene.titleAt).toBeGreaterThan(2000)
    // Sem texto novo: o rótulo continua o do marco.
    expect(scene.label).toBe('Marco 50 · Cristais de ametista')
    expect(scene.drawsNumber).toBe(true)
  })

  it('cabe no orçamento do nível 50', () => {
    const scene = screenSceneFor(50, 49)!
    const fx = levelUpEffects(50, 49)
    expect(scene.budget + fx.sparks + fx.orbit + fx.confetti + fx.stars).toBeLessThanOrEqual(
      MAX_PARTICLES
    )
  })
})

describe('palco do geodo, de 360 a 2560 px', () => {
  it('a faixa do título quebra como no navegador e o número sobe junto', () => {
    // Medido no navegador com "Marco 50 · Cristais de ametista".
    expect(geodeLabelHalf(1280)).toBe(17)
    expect(geodeLabelHalf(705)).toBe(17)
    expect(geodeLabelHalf(700)).toBe(25)
    expect(geodeLabelHalf(455)).toBe(25)
    expect(geodeLabelHalf(450)).toBe(33)
    expect(geodeStage(sceneLayout(360, 740)).ny).toBe(sceneLayout(360, 740).cy - 33)
  })

  it('o número cabe na tela e dentro do monólito', () => {
    for (const [w, h] of SCREENS) {
      const l = sceneLayout(w, h)
      const st = geodeStage(l)
      const size = `${w}x${h}`
      expect(st.ny - l.fontPx * 0.6, size).toBeGreaterThan(0)
      expect(st.ny, size).toBeLessThan(l.cy)
      expect(st.mono.x, size).toBeGreaterThan(0)
      expect(st.mono.x + st.mono.w, size).toBeLessThan(w)
      expect(st.mono.x, size).toBeLessThan(st.cx - l.fontPx * 0.7)
      expect(st.mono.y + st.mono.h, size).toBeGreaterThanOrEqual(h)
      expect(st.floor, size).toBeGreaterThan(st.ny)
    }
  })
})

describe('peças do estilhaço', () => {
  it('os retalhos cobrem o retângulo inteiro, sem sobra nem fresta', () => {
    const c = makeCells(5, 3, rng(1), 0.5)
    expect(c.polys).toHaveLength(15)
    let area = 0
    for (const p of c.polys) {
      let a = 0
      for (let i = 0; i < p.length; i += 2) {
        const j = (i + 2) % p.length
        a += p[i] * p[j + 1] - p[j] * p[i + 1]
      }
      area += Math.abs(a) / 2
    }
    expect(area).toBeCloseTo(1, 5)
  })

  it('o vidro dá uma lasca perto do golpe e um caco grande por fatia, cortes sem anel', () => {
    const net = makeCrackNet(
      { ox: 100, oy: 100, mains: 6, branches: 0, reach: 300, step: 20, wobble: 0.4 },
      rng(3)
    )
    const { cells, chords } = wedgeCells(net, 20, 60, rng(4))
    expect(cells).toHaveLength(12)
    expect(cells.filter((c) => c.ring === 0)).toHaveLength(6)
    expect(chords).toHaveLength(6)
    // Cada corte fica a uma distância diferente do golpe (não fecham um anel).
    const dists = chords.map((c) => Math.round(Math.hypot(c.ax - 100, c.ay - 100)))
    expect(new Set(dists).size).toBeGreaterThan(3)
  })
})

describe('cena do marco 50: desenho', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('nunca passa do orçamento de partículas', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx } = fakeCtx()
    for (const budget of [0, 1, 5, 8, 40, 60, 64, 80, 90]) {
      const scene = geodeScene(input(1280, 720, budget), rng(1), ctx)
      expect(scene.particles, String(budget)).toBeLessThanOrEqual(budget)
      for (const t of FRAMES) scene.draw(ctx, t)
    }
    expect(geodeScene(input(1280, 720, 60), rng(1), ctx).particles).toBe(60)
  })

  it('desenha do começo ao fim em todos os tamanhos e devolve o contexto limpo', () => {
    for (const [w, h] of SCREENS) {
      stubSprites(fakeCtx().ctx)
      const { ctx } = fakeCtx()
      const scene = geodeScene(input(w, h), rng(2), ctx)
      for (let t = 0; t <= GEODE_MS; t += 50) {
        scene.draw(ctx, t)
        expect(ctx.globalAlpha, `${w}x${h} t=${t}`).toBe(1)
        expect(ctx.globalCompositeOperation, `${w}x${h} t=${t}`).toBe('source-over')
      }
    }
  })

  it('gradientes e padrões só na montagem, nunca por quadro', () => {
    const sprite = fakeCtx()
    stubSprites(sprite.ctx)
    const { ctx, calls } = fakeCtx()
    const scene = buildScene('crystals', input(1280, 720), ctx)
    const made = (c: Record<string, number>): number =>
      (c.createLinearGradient ?? 0) + (c.createRadialGradient ?? 0) + (c.createPattern ?? 0)
    const before = { main: made(calls), sprite: made(sprite.calls) }
    expect(before.main).toBeGreaterThan(0)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(made(calls)).toBe(before.main)
    expect(made(sprite.calls)).toBe(before.sprite)
  })

  it('o quadro do soco é congelado uma vez só (e as rachaduras pintadas nele uma vez)', () => {
    const sprite = fakeCtx()
    stubSprites(sprite.ctx)
    const { ctx } = fakeCtx()
    const scene = geodeScene(input(1280, 720), rng(6), ctx)
    // O congelado é pintado no canvas escondido (setTransform da escala dele).
    const frozen = (): number => sprite.calls.setTransform ?? 0
    const start = frozen()
    scene.draw(ctx, GEODE_IMPACT_MS - 20)
    expect(frozen()).toBe(start)
    scene.draw(ctx, GEODE_IMPACT_MS + 40)
    const once = frozen()
    expect(once).toBe(start + 1)
    scene.draw(ctx, GEODE_IMPACT_MS + 300)
    scene.draw(ctx, GEODE_IMPACT_MS + 600)
    expect(frozen()).toBe(once + 1)
  })

  it('nada é desenhado depois do fim', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx, calls } = fakeCtx()
    const scene = geodeScene(input(1280, 720), rng(5), ctx)
    const before = { ...calls }
    scene.draw(ctx, GEODE_MS)
    scene.draw(ctx, GEODE_MS + 300)
    expect(calls).toEqual(before)
  })

  it('é a mesma cena toda vez (semente)', () => {
    stubSprites(fakeCtx().ctx)
    const count = (): Record<string, number> => {
      const { ctx, calls } = fakeCtx()
      const scene = geodeScene(input(1280, 720), rng(9), ctx)
      for (const t of FRAMES) scene.draw(ctx, t)
      return calls
    }
    expect(count()).toEqual(count())
  })

  it('sem contexto 2D para o pré-desenho, desenha direto e não quebra', () => {
    stubSprites(null)
    const { ctx, calls } = fakeCtx()
    const scene = geodeScene(input(360, 740), rng(3), ctx)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(calls.fill ?? 0).toBeGreaterThan(0)
    expect(calls.stroke ?? 0).toBeGreaterThan(0)
  })
})
