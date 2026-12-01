import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeCtx } from './fakeCanvas'
import { apexScene } from './apexScene'
import { apexStage, titleBox } from './apexStage'
import { APEX_MS, APEX_TITLE_MS, CORONATION_MS, LETTER_AT } from './apexTimeline'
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

const input = (w: number, h: number, budget = 80, level = 100): SceneInput => ({
  ...sceneLayout(w, h),
  level,
  color: '#ffffff',
  accent: '#f472b6',
  colors: ['#f472b6', '#facc15', '#34d399'],
  budget,
  power: 1,
  durationMs: APEX_MS
})

/** O canvas escondido das peças (null: sem contexto 2D). */
function stubSprites(sprite: CanvasRenderingContext2D | null): void {
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => sprite })
  })
}

const FRAMES = [
  0, 120, 400, 760, 820, 900, 1000, 1400, 1800, 2200, 2600, 3000, 3300, 3600, 3700, 3900, 4100,
  4300, 4500, 4650, 4700, 4750, 4870, 4990, 5000, 5020, 5200, 5450, 5500, 5650, 5900, 6100, 6300,
  6500, 6900, 7200, 7500, 7999
]

describe('cena do marco 100: ritmo e título', () => {
  it('impacto, título e duração vêm da linha do tempo da coroação', () => {
    const scene = screenSceneFor(100, 99)!
    expect(scene.kind).toBe('legendary')
    expect(scene.impactMs).toBe(CORONATION_MS)
    expect(IMPACT_MS.legendary).toBe(CORONATION_MS)
    expect(scene.titleAt).toBe(APEX_TITLE_MS)
    expect(scene.durationMs).toBe(APEX_MS)
    // Sem texto novo: a palavra, a coroa e a faixa continuam as mesmas.
    expect(scene.numberText).toBe('LENDÁRIO')
    expect(scene.label).toBe('Nível 100')
    expect(scene.crown).toBe(true)
    // A cena desenha a palavra e a coroa (o DOM só guarda o lugar).
    expect(scene.drawsNumber).toBe(true)
    expect(DRAWS_NUMBER.has('legendary')).toBe(true)
  })

  it('vale para toda centena (a faixa muda com o nível)', () => {
    for (const level of [200, 300, 1000]) {
      const scene = screenSceneFor(level, level - 1)!
      expect(scene.kind).toBe('legendary')
      expect(scene.numberText).toBe('LENDÁRIO')
      expect(scene.label).toBe(`Nível ${level}`)
    }
  })

  it('cabe no orçamento do nível 100 e a celebração dura até a cena acabar', () => {
    for (const level of [100, 200]) {
      const scene = screenSceneFor(level, level - 1)!
      const fx = levelUpEffects(level, level - 1)
      expect(scene.budget + fx.sparks + fx.orbit + fx.confetti + fx.stars).toBeLessThanOrEqual(
        MAX_PARTICLES
      )
      expect(fx.durationMs).toBeGreaterThan(scene.durationMs)
    }
  })
})

describe('palco da coroação, de 360 a 2560 px', () => {
  it('a palavra e a faixa ficam onde o título em DOM as poria', () => {
    // Medido no navegador: o bloco do título tem 209 px no 1280×720 e 99 px no 360×740.
    expect(titleBox(sceneLayout(1280, 720).fontPx).height).toBeCloseTo(209, 0)
    expect(titleBox(sceneLayout(360, 740).fontPx).height).toBeCloseTo(99, 0)
    const l = sceneLayout(1280, 720)
    const st = apexStage(l)
    expect(st.bandY + 13 + 0.01).toBeCloseTo(l.cy + 209 / 2, 0)
  })

  it('o título cabe na tela e os portais ficam dentro dela', () => {
    for (const [w, h] of SCREENS) {
      const st = apexStage(sceneLayout(w, h))
      const size = `${w}x${h}`
      expect(st.wordTop, size).toBeGreaterThan(h * 0.15)
      expect(st.bandY, size).toBeLessThan(h * 0.8)
      expect(st.cx + st.ringX + st.portalR, size).toBeLessThanOrEqual(w)
      expect(st.cy - st.ringY - st.portalR, size).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('cena do marco 100: desenho', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('nunca passa do orçamento de partículas', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx } = fakeCtx()
    for (const budget of [0, 1, 5, 8, 40, 80, 86]) {
      const scene = apexScene(input(1280, 720, budget), rng(1), ctx)
      expect(scene.particles, String(budget)).toBeLessThanOrEqual(budget)
      for (const t of FRAMES) scene.draw(ctx, t)
    }
    expect(apexScene(input(1280, 720, 80), rng(1), ctx).particles).toBe(80)
  })

  it('desenha do começo ao fim em todos os tamanhos e devolve o contexto limpo', () => {
    for (const [w, h] of SCREENS) {
      stubSprites(fakeCtx().ctx)
      const { ctx } = fakeCtx()
      const scene = apexScene(input(w, h), rng(2), ctx)
      for (let t = 0; t <= APEX_MS; t += 100) {
        scene.draw(ctx, t)
        expect(ctx.globalAlpha, `${w}x${h} t=${t}`).toBe(1)
        expect(ctx.globalCompositeOperation, `${w}x${h} t=${t}`).toBe('source-over')
      }
    }
  })

  it('depois de pintar as peças, nenhum quadro cria gradiente ou padrão', () => {
    const sprite = fakeCtx()
    stubSprites(sprite.ctx)
    const { ctx, calls } = fakeCtx()
    const scene = buildScene('legendary', input(1280, 720), ctx)
    // Primeira passada: o forno pinta cada peça uma vez, perto de ela entrar em cena.
    for (const t of FRAMES) scene.draw(ctx, t)
    const made = (c: Record<string, number>): number =>
      (c.createLinearGradient ?? 0) + (c.createRadialGradient ?? 0) + (c.createPattern ?? 0)
    const before = { main: made(calls), sprite: made(sprite.calls) }
    expect(before.sprite).toBeGreaterThan(0)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(made(calls)).toBe(before.main)
    expect(made(sprite.calls)).toBe(before.sprite)
  })

  it('o forno não pinta tudo de uma vez: as peças entram aos poucos nos primeiros quadros', () => {
    const sprite = fakeCtx()
    stubSprites(sprite.ctx)
    const { ctx } = fakeCtx()
    const scene = apexScene(input(1280, 720), rng(6), ctx)
    const painted = (): number => (sprite.calls.fill ?? 0) + (sprite.calls.drawImage ?? 0)
    const start = painted()
    scene.draw(ctx, 16)
    const first = painted() - start
    for (let t = 32; t < 900; t += 16) scene.draw(ctx, t)
    const later = painted() - start
    expect(later).toBeGreaterThan(first)
  })

  it('a palavra só aparece quando as letras começam a cair', () => {
    stubSprites(fakeCtx().ctx)
    const count = (t: number): number => {
      const { ctx, calls } = fakeCtx()
      const scene = apexScene(input(1280, 720), rng(4), ctx)
      scene.draw(ctx, t)
      return calls.drawImage ?? 0
    }
    expect(count(LETTER_AT[7] + 300)).toBeGreaterThan(count(LETTER_AT[0] - 30) + 7)
  })

  it('nada é desenhado depois do fim', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx, calls } = fakeCtx()
    const scene = apexScene(input(1280, 720), rng(5), ctx)
    const before = { ...calls }
    scene.draw(ctx, APEX_MS)
    scene.draw(ctx, APEX_MS + 300)
    expect(calls).toEqual(before)
  })

  it('é a mesma cena toda vez (semente)', () => {
    stubSprites(fakeCtx().ctx)
    const count = (): Record<string, number> => {
      const { ctx, calls } = fakeCtx()
      const scene = apexScene(input(1280, 720), rng(9), ctx)
      for (const t of FRAMES) scene.draw(ctx, t)
      return calls
    }
    expect(count()).toEqual(count())
  })

  it('sem contexto 2D para as peças, desenha o que dá e não quebra', () => {
    stubSprites(null)
    const { ctx, calls } = fakeCtx()
    const scene = apexScene(input(360, 740), rng(3), ctx)
    for (const t of FRAMES) scene.draw(ctx, t)
    expect(calls.stroke ?? 0).toBeGreaterThan(0)
    expect(calls.fillRect ?? 0).toBeGreaterThan(0)
  })

  it('outras centenas (200, 300) usam a mesma coroação', () => {
    stubSprites(fakeCtx().ctx)
    const { ctx } = fakeCtx()
    for (const level of [200, 300, 1000]) {
      const scene = apexScene(input(1280, 720, 80, level), rng(level), ctx)
      for (const t of FRAMES) scene.draw(ctx, t)
      expect(ctx.globalAlpha).toBe(1)
    }
  })
})
