import { makeNoise, makeTex, type Tex } from './genesisNoise'
import { task, type Bakery } from './genesisBake'
import { drawGlow, rng } from './sceneKit'

/**
 * Casca de explosão do marco 90 (a frente do Big Bang e as supernovas): um
 * anel torto e filamentoso, feito de centenas de brilhos em raio que varia
 * com o ângulo, com fiapos para fora. Pintado uma vez; a cena só carimba.
 */

export const SHELL_SIZE = 512
/** Raio da casca dentro da peça (px da peça). */
export const SHELL_R = 196

export interface ShellColors {
  edge: string
  mid: string
  outer: string
}

export const SHELL_GOLD: ShellColors = { edge: '#ffeef6', mid: '#fda4af', outer: '#c084fc' }
export const SHELL_PINK: ShellColors = { edge: '#ffe4f1', mid: '#f472b6', outer: '#8b5cf6' }
export const SHELL_VIOLET: ShellColors = { edge: '#e0e7ff', mid: '#a78bfa', outer: '#db2777' }

/** Raio da casca no ângulo `a` (torto, nunca um círculo perfeito). */
function shellRadius(noise: (x: number, y: number) => number, a: number): number {
  const wobble = noise(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2 + 5) - 0.5
  const fine = noise(Math.cos(a) * 7 + 1, Math.sin(a) * 7 + 1) - 0.5
  return SHELL_R * (1 + 0.16 * wobble + 0.05 * fine)
}

function wisps(
  g: CanvasRenderingContext2D,
  r: () => number,
  noise: (x: number, y: number) => number,
  c: ShellColors
): void {
  const m = SHELL_SIZE / 2
  g.lineCap = 'round'
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2
    const r0 = shellRadius(noise, a) * (0.86 + r() * 0.1)
    const len = SHELL_R * (0.04 + r() ** 2.6 * 0.2)
    const bend = (r() - 0.5) * 0.6
    g.globalAlpha = 0.08 + 0.18 * r()
    g.strokeStyle = r() < 0.5 ? c.mid : c.outer
    g.lineWidth = 0.8 + r() * 1.6
    g.beginPath()
    g.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0)
    g.quadraticCurveTo(
      m + Math.cos(a + bend * 0.5) * (r0 + len * 0.6),
      m + Math.sin(a + bend * 0.5) * (r0 + len * 0.6),
      m + Math.cos(a + bend) * (r0 + len),
      m + Math.sin(a + bend) * (r0 + len)
    )
    g.stroke()
  }
}

/** A borda acesa, em pedaços (onde o gás é mais denso), nunca um círculo fechado. */
function edgeLine(
  g: CanvasRenderingContext2D,
  noise: (x: number, y: number) => number,
  c: ShellColors
): void {
  const m = SHELL_SIZE / 2
  g.strokeStyle = c.edge
  g.lineWidth = 1.8
  let open = false
  for (let k = 0; k <= 240; k++) {
    const a = (k / 240) * Math.PI * 2
    const rad = shellRadius(noise, a) + 2
    const on = noise(Math.cos(a) * 3 + 20, Math.sin(a) * 3 + 20) > 0.48
    const x = m + Math.cos(a) * rad
    const y = m + Math.sin(a) * rad
    if (on && !open) {
      g.globalAlpha = 0.5
      g.beginPath()
      g.moveTo(x, y)
      open = true
    } else if (on) g.lineTo(x, y)
    else if (open) {
      g.stroke()
      open = false
    }
  }
  if (open) g.stroke()
}

/** A casca é pintada no forno (nos quadros do "nada"), com semente própria. */
export function makeShell(r: () => number, c: ShellColors, bakery: Bakery): Tex | null {
  const tex = makeTex(SHELL_SIZE, SHELL_SIZE)
  if (!tex) return null
  const seed = Math.floor(r() * 1e9)
  task(bakery, 20, () => paintShell(tex, rng(seed), c))
  return tex
}

function paintShell(tex: Tex, r: () => number, c: ShellColors): void {
  const g = tex.g
  const noise = makeNoise(r)
  const m = SHELL_SIZE / 2
  g.globalCompositeOperation = 'lighter'
  drawGlow(g, c.outer, m, m, SHELL_R * 1.05, 0.16)
  for (let i = 0; i < 520; i++) {
    const a = r() * Math.PI * 2
    const band = r()
    const rad = shellRadius(noise, a) * (1 - 0.22 * band ** 1.7)
    const bright = noise(Math.cos(a) * 4 + 9, Math.sin(a) * 4 + 9)
    const color = band < 0.25 ? c.edge : band < 0.6 ? c.mid : c.outer
    drawGlow(
      g,
      color,
      m + Math.cos(a) * rad,
      m + Math.sin(a) * rad,
      5 + 18 * r() * (1 - band * 0.5),
      (0.05 + 0.22 * bright) * (1 - band * 0.6)
    )
  }
  wisps(g, r, noise, c)
  edgeLine(g, noise, c)
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
}

/** Carimba a casca com o raio `rad` (px da tela), girada. */
export function drawShell(
  ctx: CanvasRenderingContext2D,
  shell: Tex | null,
  x: number,
  y: number,
  rad: number,
  rot: number,
  alpha: number
): void {
  if (!shell || alpha <= 0.002 || rad <= 1) return
  const k = rad / SHELL_R
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.globalAlpha = Math.min(1, alpha)
  ctx.drawImage(
    shell.canvas,
    -(SHELL_SIZE / 2) * k,
    -(SHELL_SIZE / 2) * k,
    SHELL_SIZE * k,
    SHELL_SIZE * k
  )
  ctx.restore()
}
