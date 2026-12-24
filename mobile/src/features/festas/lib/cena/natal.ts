// A noite de Natal: a vila está apagada, o trenó dourado cruza o céu soltando
// um pó de luz e as casas acendem atrás dele; quando passa pela árvore, a
// estrela acende. Depois os fogos, o letreiro e a mensagem.

import { addSpark, burst, createSky, drawSky, launch, resizeSky, stepSky, type Sky } from './fogos'
import {
  createSnow,
  createStars,
  drawSnow,
  drawStars,
  stepSnow,
  type Snow,
  type Stars
} from './neve'
import {
  cuesBetween,
  launchCue,
  nextIdle,
  randomCue,
  type CenaOptions,
  type Cue,
  type Fase,
  type Roteiro
} from './roteiro'
import { between, clamp01, type Rand } from './types'

export const SLEIGH_FROM = 1.4
export const SLEIGH_TO = 6.8
const TITLE_AT = 7.4
const MESSAGE_AT = 9.2

const RED = ['#ff5a4f', '#ffd25a'] as const
const GREEN = ['#4fe394', '#ffe9a8'] as const
const GOLD = ['#ffcf5a', '#ffe9a8'] as const
const ICE = ['#8fd4ff', '#ffffff'] as const
const PALETTES = [RED, GREEN, GOLD, ICE]

const CUES: readonly Cue[] = [
  { at: 6.1, x: 0.2, y: 0.24, kind: 'peonia', colors: RED },
  { at: 6.5, x: 0.8, y: 0.2, kind: 'peonia', colors: GREEN },
  { at: 7, x: 0.5, y: 0.13, kind: 'salgueiro', colors: GOLD, size: 1.15 },
  { at: 7.7, x: 0.12, y: 0.36, kind: 'anel', colors: ICE, size: 0.8 },
  { at: 7.9, x: 0.88, y: 0.38, kind: 'palmeira', colors: RED, size: 0.85 },
  { at: 8.8, x: 0.27, y: 0.16, kind: 'estrela', colors: GOLD, size: 0.8 },
  { at: 9.1, x: 0.74, y: 0.15, kind: 'peonia', colors: ICE, size: 0.9 },
  { at: 10.2, x: 0.1, y: 0.22, kind: 'salgueiro', colors: GOLD, size: 0.9 },
  { at: 10.5, x: 0.91, y: 0.2, kind: 'salgueiro', colors: GOLD, size: 0.9 }
]

export interface SleighPose {
  /** Centro do trenó, em fração da largura e da altura da janela. */
  x: number
  y: number
  /** Inclinação em graus (o nariz aponta para onde vai). */
  tilt: number
  scale: number
  visible: boolean
}

/** O voo: entra embaixo à esquerda, sobe até o meio e sai à direita. */
export function sleighAt(t: number): SleighPose {
  const p = clamp01((t - SLEIGH_FROM) / (SLEIGH_TO - SLEIGH_FROM))
  const y = (q: number): number =>
    0.4 - 0.25 * Math.sin(Math.PI * Math.min(1, q * 0.92 + 0.04)) + 0.014 * Math.sin(q * 21)
  const slope = (y(p + 0.01) - y(p - 0.01)) / 0.02
  return {
    x: -0.28 + 1.56 * p,
    y: y(p),
    tilt: Math.max(-13, Math.min(13, slope * 17)),
    scale: 0.8 + 0.35 * Math.sin(Math.PI * p),
    visible: t > SLEIGH_FROM && t < SLEIGH_TO
  }
}

/** Até onde a vila já acendeu, em fração da largura (o trenó puxa a luz). */
export function lightAt(t: number): number {
  if (t <= SLEIGH_FROM) return 0
  return t >= SLEIGH_TO ? 1.3 : Math.max(0, sleighAt(t).x + 0.02)
}

export interface NatalOptions extends CenaOptions {
  /** A ponta da árvore, em px da janela, para o tamanho dado. */
  star: (w: number, h: number) => { x: number; y: number }
}

interface State {
  sky: Sky
  snow: Snow
  stars: Stars
  starLit: boolean
  dust: number
  idleAt: number
}

/** O pó de luz que cai do trenó sobre a vila. */
function dropDust(s: State, t: number, dt: number, rand: Rand): void {
  const pose = sleighAt(t)
  if (!pose.visible) return
  const { sky } = s
  s.dust += dt * 260
  for (; s.dust >= 1; s.dust--) {
    addSpark(sky, {
      x: (pose.x - 0.09 * pose.scale + between(-0.035, 0.015, rand())) * sky.w,
      y: (pose.y + between(-0.01, 0.045, rand())) * sky.h,
      vx: between(-70, 24, rand()) * sky.unit,
      vy: between(-14, 40, rand()) * sky.unit,
      age: 0,
      life: between(1.2, 3.4, rand()),
      size: between(1.1, 2.8, rand()) * sky.unit,
      color: rand() < 0.75 ? '#ffd76a' : '#fff6dc',
      drag: 0.9,
      gravity: 46 * sky.unit,
      tail: 0.02,
      twinkle: true
    })
  }
}

export function createNatal(o: NatalOptions): Roteiro {
  const { rand } = o
  const build = (w: number, h: number): Pick<State, 'snow' | 'stars'> => ({
    snow: createSnow(w, h, rand),
    stars: createStars(w, h, 0.45, rand)
  })
  const sky = createSky(o.w, o.h, o.maxSparks)
  sky.onBurst = o.onBurst
  const s: State = { sky, ...build(o.w, o.h), starLit: false, dust: 0, idleAt: 12 }

  const lightStar = (): void => {
    const at = o.star(sky.w, sky.h)
    s.starLit = true
    burst(sky, at.x, at.y, 'estrela', GOLD, 0.55, rand)
    burst(sky, at.x, at.y, 'peonia', GOLD, 0.42, rand)
  }

  return {
    step(t, dt) {
      const before = t - dt
      dropDust(s, t, dt, rand)
      if (!s.starLit && lightAt(t) * sky.w >= o.star(sky.w, sky.h).x) lightStar()
      for (const cue of cuesBetween(CUES, before, t)) launchCue(sky, cue, rand)
      if (t >= s.idleAt) {
        launchCue(sky, randomCue(t, PALETTES, rand), rand)
        s.idleAt = nextIdle(t, rand)
      }
      stepSky(sky, dt, rand)
      stepSnow(s.snow, dt)
      s.stars.time += dt
    },
    draw(ctx) {
      drawStars(ctx, s.stars)
      drawSky(ctx, sky)
      drawSnow(ctx, s.snow)
    },
    resize(w, h) {
      resizeSky(sky, w, h)
      Object.assign(s, build(w, h))
    },
    tap(x, y) {
      launch(
        sky,
        {
          x,
          y,
          kind: randomCue(0, PALETTES, rand).kind,
          colors: PALETTES[Math.floor(rand() * PALETTES.length)],
          size: 0.85
        },
        rand
      )
    },
    faseAt: (t): Fase => (t >= MESSAGE_AT ? 'mensagem' : t >= TITLE_AT ? 'titulo' : 'abertura')
  }
}
