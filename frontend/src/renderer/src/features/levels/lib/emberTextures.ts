import { makeSprite, type Sprite } from './sceneSprite'
import { clampByte, makeFbm, paintPixels, ramp, step, type Fbm, type Rgba } from './emberNoise'

/**
 * Texturas do marco 60, geradas uma vez na montagem a partir de ruído: lava
 * (placas de crosta escura boiando no laranja), fogo turbulento, rocha, e as
 * bolas de chama e de fumaça de borda rasgada que substituem os círculos
 * lisos. Os ladrilhos viram padrões (createPattern) que a cena só desloca.
 */

const TILE = 256
const PUFF = 128

/** Rampa do fogo: [posição, r, g, b]. */
export const FIRE_RAMP = [0, 127, 29, 29, 0.3, 220, 38, 38, 0.55, 249, 115, 22, 0.8, 253, 224, 71, 1, 255, 251, 235]
const LAVA_RAMP = [0, 150, 24, 16, 0.35, 240, 96, 20, 0.7, 252, 196, 60, 1, 255, 246, 210]

export interface EmberTex {
  /** O ruído (para geometria que varia: largura dos rios, nuvens). */
  fbm: Fbm
  /** Ladrilhos (para criar padrões em qualquer contexto). */
  lavaTile: HTMLCanvasElement
  fireTile: HTMLCanvasElement
  rockTile: HTMLCanvasElement
  lava: CanvasPattern | null
  fire: CanvasPattern | null
  rock: CanvasPattern | null
  /** Chuva de cinza: riscos finos caindo (ladrilho, desliza por quadro). */
  ash: CanvasPattern | null
  /** Chamas: miolo branco, quente e vermelha; fumaça acesa por baixo; vapor. */
  flameHot: Sprite
  flameWarm: Sprite
  flameRed: Sprite
  smoke: Sprite
  steam: Sprite
}

function tile(paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = TILE
  const g = c.getContext('2d')
  if (g) paint(g)
  return c
}

function lavaPixel(f: Fbm, u: number, v: number, out: Rgba): void {
  const n = f(u, v, 5, 16)
  const m = f(u + 0.37, v + 0.71, 3, 32)
  const crust = step(0.53, 0.58, n + (m - 0.5) * 0.12)
  ramp(LAVA_RAMP, Math.min(1, Math.max(0, (0.52 - n) * 5 + m * 0.35)), out)
  const cr = 34 + 40 * m
  out[0] = clampByte(out[0] + (cr - out[0]) * crust)
  out[1] = clampByte(out[1] + (cr * 0.32 - out[1]) * crust)
  out[2] = clampByte(out[2] + (cr * 0.2 - out[2]) * crust)
  out[3] = 255
}

function firePixel(f: Fbm, u: number, v: number, out: Rgba): void {
  const ridge = 1 - Math.abs(2 * f(u, v, 5, 4) - 1)
  const k = ridge ** 3
  ramp(FIRE_RAMP, k, out)
  out[3] = clampByte(255 * Math.min(1, k * 1.4))
}

function rockPixel(f: Fbm, u: number, v: number, out: Rgba): void {
  const n = f(u, v, 6, 8)
  const fine = f(u + 0.5, v + 0.5, 2, 64)
  const c = 8 + 34 * n * n + 10 * fine
  out[0] = clampByte(c * 1.45)
  out[1] = clampByte(c * 0.62)
  out[2] = clampByte(c * 0.55)
  out[3] = 255
}

/** Bola de chama de borda rasgada, esticada para cima. `hot` 0–1 muda a rampa. */
function flamePuff(f: Fbm, hot: number, seed: number): (u: number, v: number, out: Rgba) => void {
  return (u, v, out) => {
    const dx = (u - 0.5) * 2
    const dy = (v - 0.55) * 2
    const d = Math.hypot(dx, dy * 0.8)
    const t = f(u * 0.8 + seed, v * 0.5 + seed, 5, 4)
    const shape = 1 - d + (t - 0.5) * 1.1 - Math.max(0, -dy) * 0.25
    const k = step(0, 0.75, shape)
    ramp(FIRE_RAMP, Math.min(1, k * (0.55 + 0.45 * hot) + hot * 0.15 * k), out)
    out[3] = clampByte(255 * k * (1 - step(0.7, 0.98, Math.hypot(dx, dy))))
  }
}

/** Rolo de fumaça (ou vapor): denso no meio, borda em couve-flor, barriga acesa. */
function smokePuff(f: Fbm, steam: boolean): (u: number, v: number, out: Rgba) => void {
  return (u, v, out) => {
    const d = Math.hypot(u - 0.5, v - 0.5) * 2
    const b = f(u, v, 5, 4)
    const dens = step(0.05, 0.55, 1 - d * 1.05 + (b - 0.5) * 0.9) * (1 - step(0.72, 0.98, d))
    const lit = step(0.45, 1, v) * (1 - 0.6 * dens)
    if (steam) {
      out[0] = 210
      out[1] = 200
      out[2] = 205
      out[3] = clampByte(150 * dens)
      return
    }
    const shade = 18 + 22 * b
    out[0] = clampByte(shade * 1.3 + 190 * lit)
    out[1] = clampByte(shade * 0.85 + 60 * lit)
    out[2] = clampByte(shade + 20 * lit)
    out[3] = clampByte(240 * dens)
  }
}

function paintAsh(g: CanvasRenderingContext2D, r: () => number): void {
  g.lineCap = 'round'
  for (let i = 0; i < 90; i++) {
    const x = r() * TILE
    const y = r() * TILE
    const len = 3 + r() * 9
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x - len * 0.25, y + len)
    g.strokeStyle = i % 5 === 0 ? 'rgba(251,146,60,.7)' : `rgba(170,160,160,${(0.25 + r() * 0.4).toFixed(2)})`
    g.lineWidth = 0.8 + r() * 1.2
    g.stroke()
  }
}

export function makeEmberTex(r: () => number, c0: CanvasRenderingContext2D): EmberTex {
  const f = makeFbm(r)
  const lavaTile = tile((g) => paintPixels(g, TILE, TILE, (u, v, o) => lavaPixel(f, u, v, o)))
  const fireTile = tile((g) => paintPixels(g, TILE, TILE, (u, v, o) => firePixel(f, u, v, o)))
  const rockTile = tile((g) => paintPixels(g, TILE, TILE, (u, v, o) => rockPixel(f, u, v, o)))
  const puff = (px: (u: number, v: number, out: Rgba) => void): Sprite =>
    makeSprite(-64, -64, PUFF, PUFF, 1, (g) => {
      g.setTransform(1, 0, 0, 1, 0, 0)
      paintPixels(g, PUFF, PUFF, px)
    })
  return {
    fbm: f,
    lavaTile,
    fireTile,
    rockTile,
    lava: c0.createPattern(lavaTile, 'repeat'),
    fire: c0.createPattern(fireTile, 'repeat'),
    rock: c0.createPattern(rockTile, 'repeat'),
    ash: c0.createPattern(tile((g) => paintAsh(g, r)), 'repeat'),
    flameHot: puff(flamePuff(f, 1, 0.13)),
    flameWarm: puff(flamePuff(f, 0.55, 0.41)),
    flameRed: puff(flamePuff(f, 0.1, 0.77)),
    smoke: puff(smokePuff(f, false)),
    steam: puff(smokePuff(f, true))
  }
}
