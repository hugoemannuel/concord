import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeCtx } from './fakeCanvas'
import { levelUpEffects, MAX_PARTICLES } from './levels'
import { buildScene, DRAWS_NUMBER, IMPACT_MS, type SceneInput } from './milestoneScenes'
import { rng } from './sceneKit'
import { sceneLayout, screenSceneFor } from './screenScene'
import { DISK_OUT, makeVoidArt } from './voidArt'
import { drawVoidNumber, makeVoidNumber } from './voidNumber'
import { voidScene } from './voidScene'
import { voidStage } from './voidStage'
import { VOID_IMPACT_MS, VOID_MS, VOID_TITLE_MS } from './voidTimeline'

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

const input = (w: number, h: number, budget = 72): SceneInput => ({
  ...sceneLayout(w, h),
  level: 80,
  color: '#a5b4fc',
  accent: '#312e81',
  colors: ['#a5b4fc', '#ffffff', '#312e81'],
  budget,
  power: 0.8,
  durationMs: VOID_MS
})

/** O canvas escondido dos pré-desenhos e do número (null: sem contexto 2D). */
function stubSprites(sprite: CanvasRenderingContext2D | null): void {
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => sprite })
  })
}

/** Um quadro de cada ato e dos impactos. */
const FRAMES = [
  0, 200, 600, 900, 1300, 1700, 2100, 2440, 2490, 2500, 2600, 2780, 2810, 3050, 3500, 3880, 3900,
  3950, 4100, 4300, 4549, 4550, 4600, 5000, 5300, 5700, 5899
]

describe('cena do marco 80: ritmo e título', () => {
  it('impacto, título e duração vêm da linha do tempo do horizonte de eventos', () => {
    const scene = screenSceneFor(80, 79)!
    expect(scene.kind).toBe('blackhole')
    expect(scene.impactMs).toBe(VOID_IMPACT_MS)
    expect(IMPACT_MS.blackhole).toBe(VOID_IMPACT_MS)
    expect(scene.titleAt).toBe(VOID_TITLE_MS)
    expect(scene.durationMs).toBe(VOID_MS)
    expect(scene.numberText).toBe('80')
    // Sem texto novo: o rótulo continua o do marco.
    expect(scene.label).toBe('Marco 80 · Buraco negro')
    // O 80 de obsidiana é desenhado pela cena (o DOM só guarda o lugar).
    expect(DRAWS_NUMBER.has('blackhole')).toBe(true)
    expect(scene.drawsNumber).toBe(true)
  })

  it('cabe no orçamento do nível 80', () => {
    const scene = screenSceneFor(80, 79)!
    const fx = levelUpEffects(80, 79)
    expect(scene.budget + fx.sparks + fx.orbit + fx.confetti + fx.stars).toBeLessThanOrEqual(
      MAX_PARTICLES
    )
  })
})

describe('palco do buraco negro, de 360 a 2560 px', () => {
  it('o número, o disco e o planeta cabem na tela', () => {
    for (const [w, h] of SCREENS) {
      const l = sceneLayout(w, h)
      const st = voidStage(l)
      const size = `${w}x${h}`
      expect(st.ny - l.fontPx * 0.6, size).toBeGreaterThan(0)
      expect(st.ny, size).toBeLessThan(l.cy)
      // O disco inteiro aparece (é mais largo que alto: só a largura importa).
      expect(st.rs * DISK_OUT, size).toBeLessThan(w / 2)
      expect(st.rs * 2, size).toBeLessThan(st.ny)
      // O planeta fica embaixo à esquerda, com o centro dentro da tela, e a lua entre ele e o buraco.
      expect(st.px, size).toBeGreaterThan(0)
      expect(st.px, size).toBeLessThan(st.cx)
      expect(st.py, size).toBeGreaterThan(st.ny)
      expect(st.py, size).toBeLessThan(h)
      expect(st.mx, size).toBeGreaterThan(st.px)
      expect(st.my, size).toBeLessThan(st.py)
    }
  })
})

describe('cena do marco 80: desenho', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('nunca passa do orçamento de partículas', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx } = fakeCtx()
    for (const budget of [0, 1, 5, 8, 40, 56, 72, 80, 90]) {
      const scene = voidScene(input(1280, 720, budget), rng(1), ctx)
      expect(scene.particles, String(budget)).toBeLessThanOrEqual(budget)
      for (const t of FRAMES) scene.draw(ctx, t)
    }
    expect(voidScene(input(1280, 720, 72), rng(1), ctx).particles).toBe(72)
  })

  it('desenha do começo ao fim em todos os tamanhos e devolve o contexto limpo', () => {
    for (const [w, h] of SCREENS) {
      stubSprites(fakeCtx().ctx)
      const { ctx } = fakeCtx()
      const scene = voidScene(input(w, h), rng(2), ctx)
      // Como o runner faz a cada quadro.
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      for (let t = 0; t <= VOID_MS; t += 100) {
        scene.draw(ctx, t)
        expect(ctx.globalAlpha, `${w}x${h} t=${t}`).toBe(1)
        expect(ctx.globalCompositeOperation, `${w}x${h} t=${t}`).toBe('source-over')
      }
    }
  }, 20000)

  it('gradientes e padrões só na montagem, nunca por quadro', () => {
    const sprite = fakeCtx()
    stubSprites(sprite.ctx)
    const { ctx, calls } = fakeCtx()
    const scene = buildScene('blackhole', input(1280, 720), ctx)
    const made = (c: Record<string, number>): number =>
      (c.createLinearGradient ?? 0) + (c.createRadialGradient ?? 0) + (c.createPattern ?? 0)
    const before = { main: made(calls), sprite: made(sprite.calls) }
    expect(before.main).toBeGreaterThan(0)
    expect(calls.createPattern ?? 0).toBeGreaterThan(0)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(made(calls)).toBe(before.main)
    expect(made(sprite.calls)).toBe(before.sprite)
  })

  it('o 80 só aparece quando o título entra', () => {
    stubSprites(fakeCtx().ctx)
    const st = voidStage(sceneLayout(1280, 720))
    const art = makeVoidArt(st, rng(4), fakeCtx().ctx)
    const num = makeVoidNumber(st, 80, 20, rng(4))
    const { ctx, calls } = fakeCtx()
    drawVoidNumber(ctx, st, art, num, VOID_TITLE_MS - 40, 1)
    expect(calls.drawImage ?? 0).toBe(0)
    drawVoidNumber(ctx, st, art, num, VOID_TITLE_MS + 200, 1)
    expect(calls.drawImage ?? 0).toBeGreaterThan(0)
  })

  it('o silêncio é preto com um traço: nada de céu, buraco nem número', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx, calls } = fakeCtx()
    const scene = voidScene(input(1280, 720), rng(6), ctx)
    const before = { ...calls }
    scene.draw(ctx, 2650)
    const delta = (k: string): number => (calls[k] ?? 0) - (before[k] ?? 0)
    expect(delta('stroke')).toBe(2)
    expect(delta('ellipse') + delta('clip')).toBe(0)
    expect(delta('drawImage')).toBe(1)
  })

  it('nada é desenhado depois do fim', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx, calls } = fakeCtx()
    const scene = voidScene(input(1280, 720), rng(5), ctx)
    const before = { ...calls }
    scene.draw(ctx, VOID_MS)
    scene.draw(ctx, VOID_MS + 300)
    expect(calls).toEqual(before)
  })

  it('é a mesma cena toda vez (semente)', () => {
    stubSprites(fakeCtx().ctx)
    const count = (): Record<string, number> => {
      const { ctx, calls } = fakeCtx()
      const scene = voidScene(input(1280, 720), rng(9), ctx)
      for (const t of FRAMES) scene.draw(ctx, t)
      return calls
    }
    expect(count()).toEqual(count())
  })

  it('sem contexto 2D para o pré-desenho, desenha direto e não quebra', () => {
    stubSprites(null)
    const { ctx, calls } = fakeCtx()
    const scene = voidScene(input(360, 740), rng(3), ctx)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(calls.fillText ?? 0).toBeGreaterThan(0)
    expect(calls.stroke ?? 0).toBeGreaterThan(0)
  })
})
