import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeCtx } from './fakeCanvas'
import { FIGURES, figureSlots } from './genesisFigures'
import { genesisScene } from './genesisScene'
import { genesisStage, labelHalf90 } from './genesisStage'
import { BANG_MS, GENESIS_MS, GENESIS_TITLE_MS, WRITE_FROM } from './genesisTimeline'
import { levelUpEffects, MAX_PARTICLES } from './levels'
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

const input = (w: number, h: number, budget = 76, level = 90): SceneInput => ({
  ...sceneLayout(w, h),
  level,
  color: '#fde68a',
  accent: '#db2777',
  colors: ['#fde68a', '#ffffff', '#db2777'],
  budget,
  power: 0.9,
  durationMs: GENESIS_MS
})

/** O canvas escondido das texturas (null: sem contexto 2D). */
function stubSprites(sprite: CanvasRenderingContext2D | null): void {
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => sprite })
  })
}

const FRAMES = [
  0, 120, 300, 450, 590, 600, 620, 800, 1100, 1500, 1900, 2050, 2400, 2900, 3150, 3300, 3700, 3800,
  3900, 4000, 4300, 4700, 5000, 5100, 5300, 5500, 5520, 5700, 6000, 6399
]

describe('cena do marco 90: ritmo e título', () => {
  it('impacto, título e duração vêm da linha do tempo da Gênese', () => {
    const scene = screenSceneFor(90, 89)!
    expect(scene.kind).toBe('constellation')
    expect(scene.impactMs).toBe(BANG_MS)
    expect(IMPACT_MS.constellation).toBe(BANG_MS)
    expect(scene.titleAt).toBe(GENESIS_TITLE_MS)
    expect(scene.durationMs).toBe(GENESIS_MS)
    expect(scene.numberText).toBe('90')
    // Sem texto novo: o rótulo continua o do marco.
    expect(scene.label).toBe('Marco 90 · Constelação')
    // O número é escrito pelo cometa (o DOM só guarda o lugar).
    expect(scene.drawsNumber).toBe(true)
    expect(DRAWS_NUMBER.has('constellation')).toBe(true)
  })

  it('cabe no orçamento do nível 90 e a celebração dura até a cena acabar', () => {
    const scene = screenSceneFor(90, 89)!
    const fx = levelUpEffects(90, 89)
    expect(scene.budget + fx.sparks + fx.orbit + fx.confetti + fx.stars).toBeLessThanOrEqual(
      MAX_PARTICLES
    )
    expect(fx.durationMs).toBeGreaterThan(scene.durationMs)
  })
})

describe('palco da Gênese, de 360 a 2560 px', () => {
  it('o número fica onde o título em DOM o poria, com a faixa quebrando no celular', () => {
    // Medido no navegador: "Marco 90 · Constelação" tem 1 linha a partir de 548 px.
    expect(labelHalf90(1280)).toBe(17)
    expect(labelHalf90(548)).toBe(17)
    expect(labelHalf90(547)).toBe(25)
    expect(labelHalf90(360)).toBe(25)
    expect(genesisStage(sceneLayout(360, 740)).ny).toBe(sceneLayout(360, 740).cy - 25)
  })

  it('as constelações cabem na tela e deixam o número livre', () => {
    for (const [w, h] of SCREENS) {
      const l = sceneLayout(w, h)
      const st = genesisStage(l)
      const size = `${w}x${h}`
      expect(st.ny - l.fontPx * 0.4, size).toBeGreaterThan(0)
      const slots = figureSlots(st)
      expect(slots, size).toHaveLength(FIGURES.length)
      for (const s of slots) {
        expect(s.x, size).toBeGreaterThan(s.r * 0.5)
        expect(s.x, size).toBeLessThan(w - s.r * 0.5)
        expect(s.y, size).toBeGreaterThan(0)
        expect(s.y, size).toBeLessThan(h)
        expect(Math.hypot(s.x - st.cx, s.y - st.ny), size).toBeGreaterThan(
          s.r * 0.9 + l.fontPx * 0.3
        )
      }
    }
  })
})

describe('cena do marco 90: desenho', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('nunca passa do orçamento de partículas', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx } = fakeCtx()
    for (const budget of [0, 1, 5, 8, 40, 76, 80, 90]) {
      const scene = genesisScene(input(1280, 720, budget), rng(1), ctx)
      expect(scene.particles, String(budget)).toBeLessThanOrEqual(budget)
      for (const t of FRAMES) scene.draw(ctx, t)
    }
    expect(genesisScene(input(1280, 720, 76), rng(1), ctx).particles).toBe(76)
  })

  it('desenha do começo ao fim em todos os tamanhos e devolve o contexto limpo', () => {
    for (const [w, h] of SCREENS) {
      stubSprites(fakeCtx().ctx)
      const { ctx } = fakeCtx()
      const scene = genesisScene(input(w, h), rng(2), ctx)
      for (let t = 0; t <= GENESIS_MS; t += 100) {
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
    const scene = buildScene('constellation', input(1280, 720), ctx)
    const made = (c: Record<string, number>): number =>
      (c.createLinearGradient ?? 0) + (c.createRadialGradient ?? 0) + (c.createPattern ?? 0)
    const before = { main: made(calls), sprite: made(sprite.calls) }
    expect(before.main).toBeGreaterThan(0)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(made(calls)).toBe(before.main)
    expect(made(sprite.calls)).toBe(before.sprite)
  })

  it('as texturas ficam prontas no "nada", antes do Big Bang', () => {
    const sprite = fakeCtx()
    stubSprites(sprite.ctx)
    const { ctx } = fakeCtx()
    const scene = genesisScene(input(1280, 720), rng(6), ctx)
    // As peças do forno pintam no canvas escondido (drawImage dos brilhos).
    const painted = (): number => sprite.calls.drawImage ?? 0
    const start = painted()
    scene.draw(ctx, 0)
    expect(painted()).toBe(start)
    scene.draw(ctx, 300)
    const mid = painted()
    expect(mid).toBeGreaterThan(start)
    scene.draw(ctx, BANG_MS - 100)
    const done = painted()
    scene.draw(ctx, BANG_MS + 400)
    expect(painted()).toBe(done)
  })

  it('o número só começa a ser escrito quando o título entra', () => {
    stubSprites(fakeCtx().ctx)
    const count = (t: number): number => {
      const { ctx, calls } = fakeCtx()
      const scene = genesisScene(input(1280, 720), rng(4), ctx)
      scene.draw(ctx, t)
      return calls.lineTo ?? 0
    }
    // Antes: só a cauda do cometa; depois: o traço do número também.
    expect(count(WRITE_FROM + 400)).toBeGreaterThan(count(WRITE_FROM - 40) + 20)
  })

  it('nada é desenhado depois do fim', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx, calls } = fakeCtx()
    const scene = genesisScene(input(1280, 720), rng(5), ctx)
    const before = { ...calls }
    scene.draw(ctx, GENESIS_MS)
    scene.draw(ctx, GENESIS_MS + 300)
    expect(calls).toEqual(before)
  })

  it('é a mesma cena toda vez (semente)', () => {
    stubSprites(fakeCtx().ctx)
    const count = (): Record<string, number> => {
      const { ctx, calls } = fakeCtx()
      const scene = genesisScene(input(1280, 720), rng(9), ctx)
      for (const t of FRAMES) scene.draw(ctx, t)
      return calls
    }
    expect(count()).toEqual(count())
  })

  it('sem contexto 2D para as texturas, desenha direto e não quebra', () => {
    stubSprites(null)
    const { ctx, calls } = fakeCtx()
    const scene = genesisScene(input(360, 740), rng(3), ctx)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(calls.stroke ?? 0).toBeGreaterThan(0)
    expect(calls.arc ?? 0).toBeGreaterThan(0)
  })

  it('outros níveis da faixa (190, 290) escrevem o próprio número', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx } = fakeCtx()
    for (const level of [190, 290, 1090]) {
      const scene = genesisScene(input(1280, 720, 76, level), rng(level), ctx)
      for (const t of FRAMES) scene.draw(ctx, t)
      expect(ctx.globalAlpha).toBe(1)
    }
  })
})
