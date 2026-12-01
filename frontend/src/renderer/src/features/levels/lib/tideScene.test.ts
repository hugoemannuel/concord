import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeCtx } from './fakeCanvas'
import { levelUpEffects, MAX_PARTICLES } from './levels'
import { buildScene, IMPACT_MS, type SceneInput } from './milestoneScenes'
import { rng } from './sceneKit'
import { sceneLayout, screenSceneFor } from './screenScene'
import { tideScene } from './tideScene'
import { labelHalf, tideStage } from './tideStage'
import { beastEyeX } from './tideDeep'
import { EYE_AT, TIDE_IMPACT_MS, TIDE_MS, TIDE_TITLE_MS } from './tideTimeline'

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

const input = (w: number, h: number, budget = 56): SceneInput => ({
  ...sceneLayout(w, h),
  level: 40,
  color: '#60a5fa',
  accent: '#1d4ed8',
  colors: ['#60a5fa', '#ffffff', '#1d4ed8'],
  budget,
  power: 0.4,
  durationMs: TIDE_MS
})

/** O canvas escondido dos pré-desenhos e do número (null: sem contexto 2D). */
function stubSprites(sprite: CanvasRenderingContext2D | null): void {
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => sprite })
  })
}

const FRAMES = [
  0, 250, 640, 900, 1000, 1260, 1400, 1450, 1500, 1510, 1560, 1700, 2100, 2250, 2700, 2800, 3000,
  3600, 4299
]

describe('cena do marco 40: ritmo e título', () => {
  it('impacto, título e duração vêm da linha do tempo da maré', () => {
    const scene = screenSceneFor(40, 39)!
    expect(scene.kind).toBe('ripple')
    expect(scene.impactMs).toBe(TIDE_IMPACT_MS)
    expect(IMPACT_MS.ripple).toBe(TIDE_IMPACT_MS)
    expect(scene.titleAt).toBe(TIDE_TITLE_MS)
    expect(scene.durationMs).toBe(TIDE_MS)
    expect(scene.durationMs - scene.titleAt).toBeGreaterThan(2000)
    expect(scene.numberText).toBe('40')
    // Sem texto novo: o rótulo continua o do marco.
    expect(scene.label).toBe('Marco 40 · Maré de safira')
    // O número é de água, desenhado pela cena (o DOM só guarda o lugar).
    expect(scene.drawsNumber).toBe(true)
  })

  it('cabe no orçamento do nível 40', () => {
    const scene = screenSceneFor(40, 39)!
    const fx = levelUpEffects(40, 39)
    expect(scene.budget + fx.sparks + fx.orbit + fx.confetti + fx.stars).toBeLessThanOrEqual(
      MAX_PARTICLES
    )
  })
})

describe('palco da maré, de 360 a 2560 px', () => {
  it('o número fica onde o título em DOM o poria, com a faixa quebrando no celular', () => {
    // Medido no navegador: a faixa tem 1 linha (26 px), 2 (42 px) ou 3 (58 px).
    expect(labelHalf(1280)).toBe(17)
    expect(labelHalf(600)).toBe(17)
    expect(labelHalf(580)).toBe(25)
    expect(labelHalf(400)).toBe(25)
    expect(labelHalf(360)).toBe(33)
    expect(tideStage(sceneLayout(360, 740)).ny).toBe(sceneLayout(360, 740).cy - 33)
  })

  it('o número e o cardume cabem na tela', () => {
    for (const [w, h] of SCREENS) {
      const l = sceneLayout(w, h)
      const st = tideStage(l)
      const size = `${w}x${h}`
      expect(st.ny - l.fontPx * 0.6, size).toBeGreaterThan(0)
      expect(st.ny, size).toBeLessThan(l.cy)
      expect(st.ringX, size).toBeLessThan(w / 2)
      expect(st.ny - st.ringY, size).toBeGreaterThan(0)
      expect(st.ny + st.ringY, size).toBeLessThan(h)
      expect(st.horizon, size).toBeGreaterThan(h * 0.4)
      expect(st.horizon, size).toBeLessThan(h * 0.8)
      // O olho do leviatã passa exatamente atrás do número e vem da direita.
      expect(beastEyeX(st, EYE_AT), size).toBeCloseTo(st.cx, 5)
      expect(beastEyeX(st, EYE_AT - 500), size).toBeGreaterThan(st.cx)
    }
  })
})

describe('cena do marco 40: desenho', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('nunca passa do orçamento de partículas', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx } = fakeCtx()
    for (const budget of [0, 1, 5, 8, 40, 56, 64, 80, 90]) {
      const scene = tideScene(input(1280, 720, budget), rng(1), ctx)
      expect(scene.particles, String(budget)).toBeLessThanOrEqual(budget)
      for (const t of FRAMES) scene.draw(ctx, t)
    }
    expect(tideScene(input(1280, 720, 56), rng(1), ctx).particles).toBe(56)
  })

  it('desenha do começo ao fim em todos os tamanhos e devolve o contexto limpo', () => {
    for (const [w, h] of SCREENS) {
      stubSprites(fakeCtx().ctx)
      const { ctx } = fakeCtx()
      const scene = tideScene(input(w, h), rng(2), ctx)
      for (let t = 0; t <= TIDE_MS; t += 100) {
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
    const scene = buildScene('ripple', input(1280, 720), ctx)
    const made = (c: Record<string, number>): number =>
      (c.createLinearGradient ?? 0) + (c.createRadialGradient ?? 0) + (c.createPattern ?? 0)
    const before = { main: made(calls), sprite: made(sprite.calls) }
    expect(before.main).toBeGreaterThan(0)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(made(calls)).toBe(before.main)
    expect(made(sprite.calls)).toBe(before.sprite)
  })

  it('o número só aparece quando o título entra', () => {
    const sprite = fakeCtx()
    stubSprites(sprite.ctx)
    const { ctx } = fakeCtx()
    const scene = tideScene(input(1280, 720), rng(4), ctx)
    const texts = (): number => sprite.calls.fillText ?? 0
    const start = texts()
    scene.draw(ctx, TIDE_TITLE_MS - 40)
    expect(texts()).toBe(start)
    scene.draw(ctx, TIDE_TITLE_MS + 120)
    expect(texts()).toBeGreaterThan(start)
  })

  it('nada é desenhado depois do fim', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx, calls } = fakeCtx()
    const scene = tideScene(input(1280, 720), rng(5), ctx)
    const before = { ...calls }
    scene.draw(ctx, TIDE_MS)
    scene.draw(ctx, TIDE_MS + 300)
    expect(calls).toEqual(before)
  })

  it('é a mesma cena toda vez (semente)', () => {
    stubSprites(fakeCtx().ctx)
    const count = (): Record<string, number> => {
      const { ctx, calls } = fakeCtx()
      const scene = tideScene(input(1280, 720), rng(9), ctx)
      for (const t of FRAMES) scene.draw(ctx, t)
      return calls
    }
    expect(count()).toEqual(count())
  })

  it('sem contexto 2D para o pré-desenho, desenha direto e não quebra', () => {
    stubSprites(null)
    const { ctx, calls } = fakeCtx()
    const scene = tideScene(input(360, 740), rng(3), ctx)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(calls.bezierCurveTo ?? 0).toBeGreaterThan(0)
    expect(calls.fillText ?? 0).toBeGreaterThan(0)
  })
})
