import type { MilestoneKind } from './levels'
import { APEX_IMPACT_MS, apexScene } from './apexScene'
import { LUMEN_IMPACT_MS, lumenScene } from './lumenScene'
import { GEODE_IMPACT_MS, geodeScene } from './geodeScene'
import { EMBER_IMPACT_MS, emberScene } from './emberScene'
import { TIDE_IMPACT_MS, tideScene } from './tideScene'
import { VINES_IMPACT_MS, vinesScene } from './vinesScene'
import { VOID_IMPACT_MS, voidScene } from './voidScene'
import { GENESIS_IMPACT_MS, genesisScene } from './genesisScene'
import {
  rng,
  prog,
  easeOut,
  window4,
  drawGlow,
  sparkle,
  type Scene
} from './sceneKit'

/**
 * Cenas das animações de marco (10, 20 … 100), desenhadas num <canvas> só
 * (sem um nó de DOM por partícula). Cada cena recebe o tamanho da janela e
 * quantas partículas pode usar (levelUpEffects.milestoneParticles) e devolve
 * uma função que desenha o quadro do instante `t` (ms desde o começo).
 */
export interface SceneInput {
  w: number
  h: number
  /** Nível redondo do marco (o número desenhado). */
  level: number
  /** Cor principal e escura da faixa. */
  color: string
  accent: string
  /** Cores das partículas (levelPalette). */
  colors: string[]
  /** Quantas partículas a cena pode criar. */
  budget: number
  /** Força do nível (levelIntensity.power): espalha mais no alto. */
  power: number
  durationMs: number
  /** Tamanho da fonte do número (o mesmo do título em DOM). */
  fontPx: number
  /** Centro da cena (o número fica aqui). */
  cx: number
  cy: number
}

/** Escurece/apaga tudo no fim da cena. */
const tailFade = (t: number, d: number): number => 1 - prog(t, d * 0.82, d)

// ---------- cenas ----------
//
// Regra para não alocar nada por quadro: cores são strings fixas (a
// transparência vai em ctx.globalAlpha), gradientes são criados uma vez na
// montagem (os que se mexem, em coordenadas locais + translate) e pontos
// temporários reaproveitam o mesmo objeto.

type Builder = (s: SceneInput, r: () => number, ctx: CanvasRenderingContext2D) => Scene

const WHITE = '#ffffff'
const WHITE_SOFT = 'rgba(255,255,255,.85)'

/** 10 · Prata: chuva de moedas girando, algumas estouram do centro. */
const coins: Builder = (s, r) => {
  const n = s.budget
  const size = 9 + 5 * s.power
  const g = 0.0018 * s.h
  const list = Array.from({ length: n }, (_, i) => {
    const burst = i % 3 === 0
    const a = -Math.PI / 2 + (r() - 0.5) * 2.2
    const v = (0.4 + r() * 0.4) * (0.9 + s.power * 0.3)
    return {
      x0: burst ? s.cx : r() * s.w,
      y0: burst ? s.cy : -30 - r() * s.h * 0.6,
      vx: burst ? Math.cos(a) * v : (r() - 0.5) * 0.08,
      vy: burst ? Math.sin(a) * v : 0.15 + r() * 0.25,
      g: burst ? g : g * 0.25,
      delay: burst ? r() * 180 : r() * 900,
      spin: 0.006 + r() * 0.012,
      phase: r() * Math.PI * 2,
      size: size * (0.75 + r() * 0.5),
      color: s.colors[i % s.colors.length]
    }
  })
  return {
    particles: n,
    draw(ctx, t) {
      const fade = tailFade(t, s.durationMs)
      drawGlow(ctx, s.color, s.cx, s.cy, 220 + 120 * s.power, window4(t, 0, 120, 200, 900) * 0.7)
      for (const c of list) {
        const lt = t - c.delay
        if (lt < 0) continue
        const x = c.x0 + c.vx * lt
        const y = c.y0 + c.vy * lt + 0.5 * c.g * (lt / 1000) ** 2 * 1000
        if (y > s.h + 40) continue
        const flip = Math.cos(c.phase + lt * c.spin)
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(Math.max(0.12, Math.abs(flip)), 1)
        ctx.globalAlpha = fade
        ctx.beginPath()
        ctx.arc(0, 0, c.size, 0, Math.PI * 2)
        ctx.fillStyle = flip > 0 ? c.color : s.accent
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = WHITE_SOFT
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(0, 0, c.size * 0.55, 0, Math.PI * 2)
        ctx.globalAlpha = fade * 0.8
        ctx.strokeStyle = s.accent
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.restore()
        // Brilho que passa na moeda quando ela fica de frente.
        if (flip > 0.92) sparkle(ctx, x - c.size * 0.3, y - c.size * 0.3, c.size, WHITE, fade)
      }
    }
  }
}

/** 20 · Ouro: anéis de choque dourados, raios e faíscas surfando a onda. */
const shockwave: Builder = (s, r) => {
  const n = s.budget
  const maxR = Math.hypot(s.w, s.h) * 0.62
  const rings = [0, 160, 330, 520]
  const sparks = Array.from({ length: n }, (_, i) => ({
    cos: 0,
    sin: 0,
    a: (i / n) * Math.PI * 2 + r() * 0.2,
    k: 0.75 + r() * 0.35,
    ring: i % 2,
    color: s.colors[i % s.colors.length],
    size: 2 + r() * 2.5
  }))
  for (const sp of sparks) {
    sp.cos = Math.cos(sp.a)
    sp.sin = Math.sin(sp.a)
  }
  const ringR = (t: number, start: number): number =>
    maxR * easeOut(prog(t, start + 100, start + 1500))
  return {
    particles: n,
    draw(ctx, t) {
      const fade = tailFade(t, s.durationMs)
      ctx.globalCompositeOperation = 'lighter'
      drawGlow(ctx, s.color, s.cx, s.cy, 160 + 160 * s.power, window4(t, 0, 90, 120, 700))
      // Raios de luz girando.
      const ra = window4(t, 0, 200, 900, 1800) * 0.22
      if (ra > 0) {
        ctx.save()
        ctx.translate(s.cx, s.cy)
        ctx.rotate(t * 0.0004)
        ctx.globalAlpha = ra
        ctx.fillStyle = s.color
        for (let i = 0; i < 14; i++) {
          ctx.rotate((Math.PI * 2) / 14)
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.lineTo(maxR, -maxR * 0.06)
          ctx.lineTo(maxR, maxR * 0.06)
          ctx.fill()
        }
        ctx.restore()
      }
      for (let i = 0; i < rings.length; i++) {
        const start = rings[i]
        const p = prog(t, start + 100, start + 1500)
        if (p <= 0 || p >= 1) continue
        const radius = ringR(t, start)
        ctx.beginPath()
        ctx.arc(s.cx, s.cy, radius, 0, Math.PI * 2)
        ctx.lineWidth = (18 - i * 3) * (1 - p) + 1
        ctx.globalAlpha = (1 - p) * 0.9 * fade
        ctx.strokeStyle = i % 2 ? WHITE : s.color
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(s.cx, s.cy, radius * 0.96, 0, Math.PI * 2)
        ctx.lineWidth = 2
        ctx.globalAlpha = (1 - p) * 0.6 * fade
        ctx.strokeStyle = s.accent
        ctx.stroke()
      }
      for (const sp of sparks) {
        const start = rings[sp.ring]
        const p = prog(t, start + 100, start + 1500)
        if (p <= 0 || p >= 1) continue
        const d = ringR(t, start) * sp.k
        const d0 = ringR(t - 40, start) * sp.k
        ctx.beginPath()
        ctx.moveTo(s.cx + sp.cos * d0, s.cy + sp.sin * d0)
        ctx.lineTo(s.cx + sp.cos * d, s.cy + sp.sin * d)
        ctx.lineWidth = sp.size
        ctx.globalAlpha = (1 - p) * fade
        ctx.strokeStyle = sp.color
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}

const BUILDERS: Record<MilestoneKind, Builder> = {
  coins,
  shockwave,
  vines: vinesScene,
  ripple: tideScene,
  crystals: geodeScene,
  fire: emberScene,
  prism: lumenScene,
  blackhole: voidScene,
  constellation: genesisScene,
  legendary: apexScene
}

/** Instante (ms) do "impacto" de cada cena, quando a faixa/overlay treme. */
export const IMPACT_MS: Record<MilestoneKind, number> = {
  coins: 0,
  shockwave: 100,
  vines: VINES_IMPACT_MS,
  ripple: TIDE_IMPACT_MS,
  crystals: GEODE_IMPACT_MS,
  fire: EMBER_IMPACT_MS,
  prism: LUMEN_IMPACT_MS,
  blackhole: VOID_IMPACT_MS,
  constellation: GENESIS_IMPACT_MS,
  legendary: APEX_IMPACT_MS
}

/** Cenas que desenham o próprio número (o título em DOM só deixa o espaço). */
export const DRAWS_NUMBER: ReadonlySet<MilestoneKind> = new Set([
  'ripple',
  'crystals',
  'prism',
  'blackhole',
  'fire',
  'constellation',
  'legendary'
])

/**
 * Monta a cena (partículas, gradientes e cores, uma vez só) no contexto onde
 * ela vai ser desenhada. `particles` é a contagem real, sem ajuste.
 */
export function buildScene(
  kind: MilestoneKind,
  input: SceneInput,
  ctx: CanvasRenderingContext2D
): Scene {
  const scene = BUILDERS[kind](input, rng(input.level * 7919 + 17), ctx)
  if (import.meta.env.DEV && scene.particles > input.budget) {
    console.error(`[milestone] ${kind}: ${scene.particles} partículas > budget ${input.budget}`)
  }
  return scene
}
