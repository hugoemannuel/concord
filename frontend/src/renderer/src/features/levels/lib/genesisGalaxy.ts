import { makeTex, type Tex } from './genesisNoise'
import type { GenesisStage } from './genesisStage'
import { DIVE_TO, flightAlpha, flightAt, GALAXY_FROM, looseAt } from './genesisTimeline'
import { clamp01, drawGlow, prog, rng } from './sceneKit'
import { task, type Bakery } from './genesisBake'

/**
 * As galáxias do marco 90: espirais pré-desenhadas (braços de milhares de
 * pontos, nós rosados, poeira cortando o braço, bojo dourado) espalhadas em
 * profundidade. A câmera avança entre elas (paralaxe de verdade, por
 * projeção) e mergulha no braço da maior; as estrelas de perto passam rápidas.
 */

const G = 440

interface GalaxyLook {
  arm: string
  arm2: string
  core: string
}

const LOOKS: readonly GalaxyLook[] = [
  { arm: '#f9a8d4', arm2: '#c4b5fd', core: '#fde68a' },
  { arm: '#a5b4fc', arm2: '#93c5fd', core: '#fff1c4' },
  { arm: '#fde68a', arm2: '#f472b6', core: '#ffffff' }
]

const gauss = (r: () => number): number => (r() + r() + r() - 1.5) / 1.5

/** Pontos dos braços, agrupados por cor e força (um caminho por grupo: montagem rápida). */
function arms(g: CanvasRenderingContext2D, r: () => number, look: GalaxyLook, n: number): void {
  const m = G / 2
  const R = G * 0.47
  const colors = [look.core, look.arm, look.arm2]
  for (let c = 0; c < 3; c++) {
    for (let lv = 0; lv < 4; lv++) {
      g.globalAlpha = 0.14 + 0.15 * lv
      g.fillStyle = colors[c]
      g.beginPath()
      const count = Math.floor(n / 12) * (c === 0 ? 0.6 : 1.2)
      for (let i = 0; i < count; i++) {
        const arm = i % 2
        const t = c === 0 ? r() * 0.22 : 0.12 + 0.88 * r() ** 0.8
        const a = arm * Math.PI + 4.1 * t + gauss(r) * (0.5 * (1.05 - t) + 0.2)
        const d = (0.04 + 0.92 * t) * R * (1 + gauss(r) * 0.07)
        // Os de fora apagam mais: pula parte deles nos grupos fortes.
        if (lv >= 2 && r() < t * 0.7) continue
        const sz = 0.7 + r() * (t < 0.3 ? 1.2 : 1.8)
        g.rect(m + Math.cos(a) * d, m + Math.sin(a) * d, sz, sz)
      }
      g.fill()
    }
  }
}

/** A luz difusa do braço (sem ela os pontos viram um colar). */
function haze(g: CanvasRenderingContext2D, r: () => number, look: GalaxyLook): void {
  const m = G / 2
  const R = G * 0.47
  for (let i = 0; i < 260; i++) {
    const arm = i % 2
    const t = r() ** 0.9
    const a = arm * Math.PI + 4.1 * t + gauss(r) * 0.18
    const d = (0.04 + 0.92 * t) * R
    drawGlow(
      g,
      r() < 0.5 ? look.arm : look.arm2,
      m + Math.cos(a) * d,
      m + Math.sin(a) * d,
      10 + 26 * r() * (1 - t * 0.4),
      0.07 + 0.08 * (1 - t)
    )
  }
}

function lanes(g: CanvasRenderingContext2D, r: () => number): void {
  const m = G / 2
  const R = G * 0.47
  g.globalCompositeOperation = 'destination-out'
  for (let lv = 0; lv < 3; lv++) {
    g.globalAlpha = 0.06 + 0.05 * lv
    g.beginPath()
    for (let i = 0; i < 240; i++) {
      const arm = i % 2
      const t = 0.12 + r() * 0.7
      const a = arm * Math.PI + 4.1 * t - 0.22 + gauss(r) * 0.06
      const d = (0.04 + 0.92 * t) * R
      const x = m + Math.cos(a) * d
      const y = m + Math.sin(a) * d
      const rad = 1.5 + r() * 4
      g.moveTo(x + rad, y)
      g.arc(x, y, rad, 0, Math.PI * 2)
    }
    g.fill()
  }
  g.globalCompositeOperation = 'lighter'
}

function knots(g: CanvasRenderingContext2D, r: () => number, look: GalaxyLook): void {
  const m = G / 2
  const R = G * 0.47
  for (let i = 0; i < 46; i++) {
    const arm = i % 2
    const t = 0.25 + r() * 0.65
    const a = arm * Math.PI + 4.1 * t + gauss(r) * 0.1
    const d = (0.04 + 0.92 * t) * R
    drawGlow(
      g,
      r() < 0.7 ? '#f472b6' : look.arm2,
      m + Math.cos(a) * d,
      m + Math.sin(a) * d,
      3 + r() * 7,
      0.55
    )
  }
}

/** A galáxia em etapas (uma por quadro no forno): base e luz difusa, braços, poeira e bojo. */
function galaxySteps(
  tex: Tex,
  r: () => number,
  look: GalaxyLook,
  soft: Tex | null
): (() => void)[] {
  const g = tex.g
  const m = G / 2
  return [
    () => {
      g.globalCompositeOperation = 'lighter'
      drawGlow(g, look.arm2, m, m, G * 0.5, 0.26)
      haze(g, r, look)
    },
    () => {
      g.globalCompositeOperation = 'lighter'
      arms(g, r, look, 7000)
    },
    () => {
      lanes(g, r)
      knots(g, r, look)
      drawGlow(g, look.core, m, m, G * 0.24, 0.65)
      drawGlow(g, '#ffffff', m, m, G * 0.08, 1)
      g.globalCompositeOperation = 'source-over'
      g.globalAlpha = 1
      if (soft) blur(tex, soft)
    }
  ]
}

/** Versão borrada (a nuvem ainda solta, antes de condensar), copiada da espiral pronta. */
function blur(src: Tex, soft: Tex): void {
  soft.g.drawImage(src.canvas, 0, 0, soft.w, soft.h)
}

interface Galaxy {
  x: number
  y: number
  z: number
  size: number
  squash: number
  rot: number
  spin: number
  look: number
}

export interface Galaxies {
  sharp: (Tex | null)[]
  soft: (Tex | null)[]
  list: Galaxy[]
  /** Estrelas que passam perto (partículas). */
  fx: Float32Array
  fy: Float32Array
  fz: Float32Array
}

/** Profundidade que a câmera percorre no voo. */
const TRAVEL = 3.4
const HERO = { x: 0.18, y: 0.06, z: 3.75, size: 0.95, squash: 0.78, rot: 0.4, spin: 1, look: 0 }

export function makeGalaxies(r: () => number, flyby: number, bakery: Bakery): Galaxies {
  const sharp = LOOKS.map(() => makeTex(G, G))
  const soft = LOOKS.map(() => makeTex(G / 8, G / 8))
  LOOKS.forEach((look, i) => {
    const seed = Math.floor(r() * 1e9)
    const tex = sharp[i]
    const small = soft[i]
    if (!tex) return
    for (const step of galaxySteps(tex, rng(seed), look, small)) task(bakery, 24, step)
  })
  const list: Galaxy[] = [HERO]
  for (let i = 0; i < 13; i++) {
    const side = i % 2 ? 1 : -1
    list.push({
      x: side * (0.25 + r() * 1.4),
      y: (r() - 0.5) * 1.6,
      z: 0.7 + (i / 13) * 4.6 + r() * 0.4,
      size: 0.22 + r() * 0.38,
      squash: 0.3 + r() * 0.6,
      rot: r() * Math.PI * 2,
      spin: r() < 0.5 ? -1 : 1,
      look: i % 3
    })
  }
  const fx = new Float32Array(flyby)
  const fy = new Float32Array(flyby)
  const fz = new Float32Array(flyby)
  for (let i = 0; i < flyby; i++) {
    const a = r() * Math.PI * 2
    const d = 0.12 + r() * 0.9
    fx[i] = Math.cos(a) * d
    fy[i] = Math.sin(a) * d
    fz[i] = r() * TRAVEL
  }
  return { sharp, soft, list, fx, fy, fz }
}

/** Uma galáxia na tela: a nuvem borrada some enquanto a espiral aparece, girando. */
function drawOne(
  ctx: CanvasRenderingContext2D,
  gx: Galaxies,
  g: Galaxy,
  px: number,
  py: number,
  size: number,
  t: number,
  alpha: number
): void {
  const loose = looseAt(t)
  const spin = g.rot + g.spin * (0.00025 * t + 2.2 * loose)
  ctx.save()
  ctx.translate(px, py)
  ctx.rotate(g.rot * 0.3)
  ctx.scale(1, g.squash)
  ctx.rotate(spin)
  const s = size * (1 + 0.5 * loose)
  const soft = gx.soft[g.look]
  const sharp = gx.sharp[g.look]
  if (soft && loose > 0.01) {
    ctx.globalAlpha = clamp01(alpha * loose)
    ctx.drawImage(soft.canvas, -s, -s, s * 2, s * 2)
  }
  if (sharp) {
    ctx.globalAlpha = clamp01(alpha * (1 - loose * 0.85))
    ctx.drawImage(sharp.canvas, -size, -size, size * 2, size * 2)
  }
  ctx.restore()
}

const FLYBY_COLORS = ['#fff4d6', '#f9a8d4', '#c7d2fe'] as const

/** Câmera na profundidade (0 → TRAVEL), mais rápida no meio. */
const camZ = (t: number): number => flightAt(t) * TRAVEL

function drawFlyby(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  gx: Galaxies,
  t: number,
  a: number
): void {
  const zc = camZ(t)
  const zp = camZ(t - 60)
  const unit = st.min * 0.55
  ctx.lineCap = 'round'
  for (let i = 0; i < gx.fx.length; i++) {
    const dz = ((((gx.fz[i] - zc) % TRAVEL) + TRAVEL) % TRAVEL) + 0.05
    const dzp = dz + (zc - zp)
    const k = unit / dz
    const kp = unit / dzp
    const near = clamp01(1.4 - dz)
    if (near <= 0) continue
    const al = clamp01(near * a * prog(dz, 0.05, 0.25))
    const x = gx.fx[i] * k
    const y = gx.fy[i] * k
    ctx.globalAlpha = al * 0.5
    ctx.strokeStyle = FLYBY_COLORS[i % 3]
    ctx.lineWidth = (0.6 + 1.6 * near) * st.unit
    ctx.beginPath()
    ctx.moveTo(gx.fx[i] * kp, gx.fy[i] * kp)
    ctx.lineTo(x, y)
    ctx.stroke()
    drawGlow(ctx, FLYBY_COLORS[i % 3], x, y, (3 + 9 * near) * st.unit, al)
  }
}

/** Todas as galáxias e as estrelas de passagem, no giro da câmera. */
export function drawGalaxies(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  gx: Galaxies,
  t: number,
  rot: number
): void {
  const a = flightAlpha(t)
  if (a <= 0.002 || t < GALAXY_FROM) return
  const zc = camZ(t)
  const unit = st.min * 0.55
  ctx.save()
  ctx.translate(st.cx, st.ny)
  ctx.rotate(rot)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = gx.list.length - 1; i >= 0; i--) {
    const g = gx.list[i]
    const dz = g.z - zc
    if (dz <= 0.08) continue
    const k = unit / dz
    const hero = i === 0
    const pass = hero ? 1 - prog(t, DIVE_TO - 180, DIVE_TO) : clamp01((dz - 0.1) / 0.5)
    drawOne(ctx, gx, g, g.x * k, g.y * k, g.size * k, t, a * pass * clamp01(2.2 - dz * 0.3))
  }
  drawFlyby(ctx, st, gx, t, a)
  ctx.restore()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
