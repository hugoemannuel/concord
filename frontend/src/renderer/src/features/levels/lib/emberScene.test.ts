import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeCtx } from './fakeCanvas'
import { levelUpEffects, MAX_PARTICLES } from './levels'
import { buildScene, IMPACT_MS, type SceneInput } from './milestoneScenes'
import { rng } from './sceneKit'
import { sceneLayout, screenSceneFor } from './screenScene'
import { emberScene } from './emberScene'
import { emberLabelHalf, emberStage } from './emberStage'
import { EMBER_IMPACT_MS, EMBER_MS, EMBER_TITLE_MS, NOVA_AT } from './emberTimeline'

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

const input = (w: number, h: number, budget = 64): SceneInput => ({
  ...sceneLayout(w, h),
  level: 60,
  color: '#f87171',
  accent: '#b91c1c',
  colors: ['#f87171', '#ffffff', '#b91c1c'],
  budget,
  power: 0.6,
  durationMs: EMBER_MS
})

/** O canvas escondido dos pré-desenhos (null: sem contexto 2D). */
function stubSprites(sprite: CanvasRenderingContext2D | null): void {
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => sprite })
  })
}

const FRAMES = [
  0, 300, 640, 700, 900, 1250, 1500, 1800, 2000, 2250, 2450, 2600, 2650, 2670, 2800, 3000, 3100,
  3150, 3500, 3800, 4000, 4100, 4150, 4400, 4800, 5099
]

describe('cena do marco 60: ritmo e título', () => {
  it('impacto, título e duração vêm da linha do tempo da erupção', () => {
    const scene = screenSceneFor(60, 59)!
    expect(scene.kind).toBe('fire')
    expect(scene.impactMs).toBe(EMBER_IMPACT_MS)
    expect(IMPACT_MS.fire).toBe(EMBER_IMPACT_MS)
    expect(scene.titleAt).toBe(EMBER_TITLE_MS)
    expect(scene.durationMs).toBe(EMBER_MS)
    expect(scene.numberText).toBe('60')
    // Sem texto novo: o rótulo continua o do marco.
    expect(scene.label).toBe('Marco 60 · Fogo de rubi')
    // O número sai da forja, desenhado pela cena (o DOM só guarda o lugar).
    expect(scene.drawsNumber).toBe(true)
  })

  it('cabe no orçamento do nível 60', () => {
    const scene = screenSceneFor(60, 59)!
    const fx = levelUpEffects(60, 59)
    expect(scene.budget + fx.sparks + fx.orbit + fx.confetti + fx.stars).toBeLessThanOrEqual(
      MAX_PARTICLES
    )
  })
})

describe('palco da erupção, de 360 a 2560 px', () => {
  it('o número fica onde o título em DOM o poria, com a faixa quebrando no celular', () => {
    // Medido no navegador: a faixa tem 1 linha (26 px), 2 (42 px) ou 3 (58 px).
    expect(emberLabelHalf(1280)).toBe(17)
    expect(emberLabelHalf(552)).toBe(17)
    expect(emberLabelHalf(550)).toBe(25)
    expect(emberLabelHalf(360)).toBe(25)
    expect(emberLabelHalf(320)).toBe(33)
    expect(emberStage(sceneLayout(360, 740)).ny).toBe(sceneLayout(360, 740).cy - 25)
  })

  it('número, vulcão e horizonte cabem na tela', () => {
    for (const [w, h] of SCREENS) {
      const l = sceneLayout(w, h)
      const st = emberStage(l)
      const size = `${w}x${h}`
      expect(st.ny - l.fontPx * 0.6, size).toBeGreaterThan(0)
      expect(st.ny, size).toBeLessThan(l.cy)
      expect(st.craterY, size).toBeGreaterThan(h * 0.2)
      expect(st.craterY, size).toBeLessThan(st.horizon)
      expect(st.volcanoHalf * 2, size).toBeLessThan(w)
      expect(st.horizon, size).toBeLessThan(h * 0.7)
    }
  })
})

describe('cena do marco 60: desenho', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('nunca passa do orçamento de partículas', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx } = fakeCtx()
    for (const budget of [0, 1, 5, 8, 40, 64, 80, 90]) {
      const scene = emberScene(input(1280, 720, budget), rng(1), ctx)
      expect(scene.particles, String(budget)).toBeLessThanOrEqual(budget)
      for (const t of FRAMES) scene.draw(ctx, t)
    }
    expect(emberScene(input(1280, 720, 64), rng(1), ctx).particles).toBe(64)
  })

  it('desenha do começo ao fim em todos os tamanhos e devolve o contexto limpo', () => {
    for (const [w, h] of SCREENS) {
      stubSprites(fakeCtx().ctx)
      const { ctx } = fakeCtx()
      const scene = emberScene(input(w, h), rng(2), ctx)
      for (let t = 0; t <= EMBER_MS; t += 100) {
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
    const scene = buildScene('fire', input(1280, 720), ctx)
    const made = (c: Record<string, number>): number =>
      (c.createLinearGradient ?? 0) + (c.createRadialGradient ?? 0) + (c.createPattern ?? 0)
    const before = { main: made(calls), sprite: made(sprite.calls) }
    expect(before.main + before.sprite).toBeGreaterThan(0)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(made(calls)).toBe(before.main)
    expect(made(sprite.calls)).toBe(before.sprite)
  })

  it('o papel queima com a forja recortada nos buracos e o impacto 2 treme o canvas', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx, calls } = fakeCtx()
    const scene = emberScene(input(1280, 720), rng(4), ctx)
    scene.draw(ctx, EMBER_IMPACT_MS - 20)
    const before = calls.clip ?? 0
    scene.draw(ctx, EMBER_IMPACT_MS + 150)
    // Antes: só o recorte dos rios; depois, também o dos buracos do papel.
    expect((calls.clip ?? 0) - before).toBeGreaterThan(before)
    const moved = calls.translate ?? 0
    scene.draw(ctx, NOVA_AT - 300)
    const calm = (calls.translate ?? 0) - moved
    scene.draw(ctx, NOVA_AT + 60)
    expect((calls.translate ?? 0) - moved - calm).toBeGreaterThan(calm)
  })

  it('nada é desenhado depois do fim', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx, calls } = fakeCtx()
    const scene = emberScene(input(1280, 720), rng(5), ctx)
    const before = { ...calls }
    scene.draw(ctx, EMBER_MS)
    scene.draw(ctx, EMBER_MS + 300)
    expect(calls).toEqual(before)
  })

  it('é a mesma cena toda vez (semente)', () => {
    stubSprites(fakeCtx().ctx)
    const count = (): Record<string, number> => {
      const { ctx, calls } = fakeCtx()
      const scene = emberScene(input(1280, 720), rng(9), ctx)
      for (const t of FRAMES) scene.draw(ctx, t)
      return calls
    }
    expect(count()).toEqual(count())
  })

  it('sem contexto 2D para o pré-desenho, desenha direto e não quebra', () => {
    stubSprites(null)
    const { ctx, calls } = fakeCtx()
    const scene = emberScene(input(360, 740), rng(3), ctx)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(calls.bezierCurveTo ?? 0).toBeGreaterThan(0)
    expect(calls.fillText ?? 0).toBeGreaterThan(0)
  })
})
