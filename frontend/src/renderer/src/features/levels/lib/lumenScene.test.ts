import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeCtx } from './fakeCanvas'
import { levelUpEffects, MAX_PARTICLES } from './levels'
import { lumenScene } from './lumenScene'
import { lumenLabelHalf, lumenStage } from './lumenStage'
import {
  CUTS,
  LUMEN_IMPACT_MS,
  LUMEN_MS,
  LUMEN_TITLE_MS,
  NOVA_AT,
  REVEAL_AT
} from './lumenTimeline'
import { buildScene, DRAWS_NUMBER, IMPACT_MS, type SceneInput } from './milestoneScenes'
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

const input = (w: number, h: number, budget = 68): SceneInput => ({
  ...sceneLayout(w, h),
  level: 70,
  color: '#67e8f9',
  accent: '#0e7490',
  colors: ['#67e8f9', '#ffffff', '#0e7490'],
  budget,
  power: 0.7,
  durationMs: LUMEN_MS
})

/** O canvas escondido dos pré-desenhos e do número (null: sem contexto 2D). */
function stubSprites(sprite: CanvasRenderingContext2D | null): void {
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => sprite })
  })
}

const FRAMES = [
  0, 200, 480, 520, 700, 1000, 1300, 1450, 1499, 1500, 1520, 1600, 1900, 2300, 2600, 2900, 3000,
  3040, 3200, 3400, 3480, 3500, 3700, 4000, 4300, 4350, 4400, 4700, 5100, 5499
]

describe('cena do marco 70: ritmo e título', () => {
  it('impacto, título e duração vêm da linha do tempo da catedral de luz', () => {
    const scene = screenSceneFor(70, 69)!
    expect(scene.kind).toBe('prism')
    expect(scene.impactMs).toBe(LUMEN_IMPACT_MS)
    expect(IMPACT_MS.prism).toBe(LUMEN_IMPACT_MS)
    expect(scene.titleAt).toBe(LUMEN_TITLE_MS)
    expect(scene.durationMs).toBe(LUMEN_MS)
    expect(scene.numberText).toBe('70')
    // Sem texto novo: o rótulo continua o do marco.
    expect(scene.label).toBe('Marco 70 · Prisma de diamante')
    // O número lapidado é desenhado pela cena (o DOM só guarda o lugar).
    expect(scene.drawsNumber).toBe(true)
    expect(DRAWS_NUMBER.has('prism')).toBe(true)
  })

  it('cabe no orçamento do nível 70', () => {
    const scene = screenSceneFor(70, 69)!
    const fx = levelUpEffects(70, 69)
    expect(scene.budget + fx.sparks + fx.orbit + fx.confetti + fx.stars).toBeLessThanOrEqual(
      MAX_PARTICLES
    )
  })
})

describe('palco da catedral, de 360 a 2560 px', () => {
  it('o número fica onde o título em DOM o poria, com a faixa quebrando no celular', () => {
    // Medido no navegador com "Marco 70 · Prisma de diamante".
    expect(lumenLabelHalf(1280)).toBe(17)
    expect(lumenLabelHalf(680)).toBe(17)
    expect(lumenLabelHalf(640)).toBe(25)
    expect(lumenLabelHalf(420)).toBe(25)
    expect(lumenLabelHalf(400)).toBe(33)
    expect(lumenStage(sceneLayout(360, 740)).ny).toBe(sceneLayout(360, 740).cy - 33)
  })

  it('o número, a pedra e o diamante cabem na tela', () => {
    for (const [w, h] of SCREENS) {
      const l = sceneLayout(w, h)
      const st = lumenStage(l)
      const size = `${w}x${h}`
      expect(st.ny - l.fontPx * 0.6, size).toBeGreaterThan(0)
      expect(st.ny, size).toBeLessThan(l.cy)
      // A pedra cobre o número inteiro e não sai da tela.
      expect(st.stoneX, size).toBeGreaterThan(l.fontPx * 0.7)
      expect(st.stoneX * 1.2, size).toBeLessThan(w / 2 + 1)
      expect(st.ny - st.stoneY * 1.2, size).toBeGreaterThan(0)
      expect(st.ny - st.gem, size).toBeGreaterThan(0)
      expect(st.ny + st.gem, size).toBeLessThan(h)
    }
  })
})

describe('cena do marco 70: desenho', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('nunca passa do orçamento de partículas', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx } = fakeCtx()
    for (const budget of [0, 1, 5, 8, 40, 68, 80, 90]) {
      const scene = lumenScene(input(1280, 720, budget), rng(1), ctx)
      expect(scene.particles, String(budget)).toBeLessThanOrEqual(budget)
      for (const t of FRAMES) scene.draw(ctx, t)
    }
    expect(lumenScene(input(1280, 720, 68), rng(1), ctx).particles).toBe(68)
  })

  it('desenha do começo ao fim em todos os tamanhos e devolve o contexto limpo', () => {
    for (const [w, h] of SCREENS) {
      stubSprites(fakeCtx().ctx)
      const { ctx } = fakeCtx()
      const scene = lumenScene(input(w, h), rng(2), ctx)
      for (let t = 0; t <= LUMEN_MS; t += 100) {
        scene.draw(ctx, t)
        expect(ctx.globalAlpha, `${w}x${h} t=${t}`).toBe(1)
        expect(ctx.globalCompositeOperation, `${w}x${h} t=${t}`).toBe('source-over')
      }
    }
  })

  it('save e restore sempre aos pares (o tremor e as peças não vazam para o quadro seguinte)', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx, calls } = fakeCtx()
    const scene = lumenScene(input(1280, 720), rng(6), ctx)
    for (const t of FRAMES) {
      scene.draw(ctx, t)
      expect(calls.save ?? 0, `t=${t}`).toBe(calls.restore ?? 0)
    }
  })

  it('gradientes e padrões só na montagem, nunca por quadro', () => {
    const sprite = fakeCtx()
    stubSprites(sprite.ctx)
    const { ctx, calls } = fakeCtx()
    const scene = buildScene('prism', input(1280, 720), ctx)
    const made = (c: Record<string, number>): number =>
      (c.createLinearGradient ?? 0) + (c.createRadialGradient ?? 0) + (c.createPattern ?? 0)
    const before = { main: made(calls), sprite: made(sprite.calls) }
    expect(before.main).toBeGreaterThan(0)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(made(calls)).toBe(before.main)
    expect(made(sprite.calls)).toBe(before.sprite)
  })

  it('treme dentro do canvas nos impactos 2 e 3, e só neles', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx } = fakeCtx()
    const moves: number[] = []
    const real = ctx.translate.bind(ctx)
    ;(ctx as unknown as { translate: (x: number, y: number) => void }).translate = (x, y) => {
      moves.push(Math.abs(x) + Math.abs(y))
      real(x, y)
    }
    const scene = lumenScene(input(1280, 720), rng(7), ctx)
    // O primeiro translate do quadro é o do tremor.
    const shakeAt = (t: number): number => {
      moves.length = 0
      scene.draw(ctx, t)
      return moves[0]
    }
    expect(shakeAt(1000)).toBe(0)
    expect(shakeAt(LUMEN_IMPACT_MS + 20)).toBe(0)
    expect(shakeAt(REVEAL_AT + 15)).toBeGreaterThan(1)
    expect(shakeAt(NOVA_AT + 15)).toBeGreaterThan(1)
    expect(shakeAt(5200)).toBe(0)
  })

  it('nada é desenhado depois do fim', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx, calls } = fakeCtx()
    const scene = lumenScene(input(1280, 720), rng(5), ctx)
    const before = { ...calls }
    scene.draw(ctx, LUMEN_MS)
    scene.draw(ctx, LUMEN_MS + 300)
    expect(calls).toEqual(before)
  })

  it('é a mesma cena toda vez (semente)', () => {
    stubSprites(fakeCtx().ctx)
    const count = (): Record<string, number> => {
      const { ctx, calls } = fakeCtx()
      const scene = lumenScene(input(1280, 720), rng(9), ctx)
      for (const t of FRAMES) scene.draw(ctx, t)
      return calls
    }
    expect(count()).toEqual(count())
  })

  it('sem contexto 2D para o pré-desenho, desenha direto e não quebra', () => {
    stubSprites(null)
    const { ctx, calls } = fakeCtx()
    const scene = lumenScene(input(360, 740), rng(3), ctx)
    const texts = (): number => calls.fillText ?? 0
    for (const t of FRAMES.filter((f) => f < CUTS[0])) scene.draw(ctx, t)
    // O número não existe antes do primeiro corte.
    expect(texts()).toBe(0)
    for (const t of FRAMES.filter((f) => f >= CUTS[0])) scene.draw(ctx, t)
    expect(texts()).toBeGreaterThan(0)
    expect(calls.fill ?? 0).toBeGreaterThan(0)
  })
})
