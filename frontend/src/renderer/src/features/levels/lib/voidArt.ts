import { glow, hexA } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'
import type { VoidStage } from './voidStage'

/**
 * Peças do marco 80 pré-desenhadas uma vez: o céu (dois mosaicos de estrelas
 * que viram padrão), o disco de acreção visto de cima, o halo que a luz do
 * disco faz por cima da sombra, o jato e o fundo do espaço.
 */

/** Raios do disco, em raios da sombra. */
export const DISK_IN = 1.18
export const DISK_OUT = 3.4
export const HALO_OUT = 1.75

export const HOT = '#fff4dc'
export const ORANGE = '#ff9a3c'
export const EMBER = '#e2531f'
export const INDIGO = '#6366f1'
export const PALE = '#a5b4fc'
export const DEEP = '#312e81'

const STAR_COLORS = ['#ffffff', '#ffffff', '#dbe3ff', '#c7d2fe', '#ffe9cf'] as const

export interface VoidArt {
  far: Sprite
  near: Sprite
  disk: Sprite
  halo: Sprite
  /** Anel de Einstein: a luz das estrelas de trás esticada em arcos em volta da sombra. */
  ring: Sprite
  jet: Sprite
  /** Brilhos grandes e lisos (o brilho de 64 px do kit faz degraus quando cresce). */
  white: Sprite
  pale: Sprite
  hot: Sprite
  indigo: Sprite
  /** Fundo do espaço, centrado no buraco. */
  space: CanvasGradient
}

/** Mosaico de estrelas (repete sem emenda: as da borda são redesenhadas do outro lado). */
function starTile(size: number, count: number, big: number, r: () => number): Sprite {
  return makeSprite(0, 0, size, size, 1, (g) => {
    for (let i = 0; i < count; i++) {
      const x = r() * size
      const y = r() * size
      const bright = i < big
      const rad = bright ? 0.9 + r() * 1.1 : 0.35 + r() ** 2 * 0.9
      const color = STAR_COLORS[Math.floor(r() * STAR_COLORS.length)]
      g.globalAlpha = bright ? 0.9 : 0.25 + r() * 0.6
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) {
          const sx = x + dx
          const sy = y + dy
          if (sx < -12 || sy < -12 || sx > size + 12 || sy > size + 12) continue
          if (bright) g.drawImage(glow(color), sx - rad * 5, sy - rad * 5, rad * 10, rad * 10)
          g.fillStyle = color
          g.beginPath()
          g.arc(sx, sy, rad, 0, Math.PI * 2)
          g.fill()
        }
      }
    }
    g.globalAlpha = 1
  })
}

/** Cor da matéria do disco a uma fração `f` (0 = borda de dentro, 1 = de fora). */
function diskColor(f: number): string {
  if (f < 0.12) return HOT
  if (f < 0.35) return '#ffc36b'
  if (f < 0.6) return ORANGE
  if (f < 0.78) return EMBER
  return f < 0.9 ? INDIGO : PALE
}

/** Anel com fios de matéria em arcos de vários tamanhos (o "giro" vem da rotação). */
function paintStreams(
  g: CanvasRenderingContext2D,
  rin: number,
  rout: number,
  count: number,
  r: () => number
): void {
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < count; i++) {
    const f = r() ** 1.6
    const rad = rin + f * (rout - rin)
    const a = r() * Math.PI * 2
    g.globalAlpha = (0.08 + r() * 0.35) * (1 - f * 0.6)
    g.strokeStyle = diskColor(f)
    g.lineWidth = 0.6 + r() * 2.6 * (1 - f * 0.5)
    g.beginPath()
    g.arc(0, 0, rad, a, a + 0.25 + r() * 2.4)
    g.stroke()
  }
  // Faixas escuras de poeira cortando a luz.
  g.globalCompositeOperation = 'source-over'
  g.strokeStyle = '#0a0614'
  for (let i = 0; i < count / 5; i++) {
    const rad = rin * 1.15 + r() * (rout - rin * 1.15)
    const a = r() * Math.PI * 2
    g.globalAlpha = 0.15 + r() * 0.3
    g.lineWidth = 1 + r() * 4
    g.beginPath()
    g.arc(0, 0, rad, a, a + 0.4 + r() * 1.6)
    g.stroke()
  }
  g.globalAlpha = 1
}

function makeDisk(rs: number, r: () => number): Sprite {
  const ro = rs * DISK_OUT
  const ri = rs * DISK_IN
  return makeSprite(-ro, -ro, ro * 2, ro * 2, 1, (g) => {
    const grad = g.createRadialGradient(0, 0, ri, 0, 0, ro)
    grad.addColorStop(0, hexA(HOT, 1))
    grad.addColorStop(0.08, hexA('#ffd89a', 0.95))
    grad.addColorStop(0.25, hexA(ORANGE, 0.75))
    grad.addColorStop(0.5, hexA(EMBER, 0.45))
    grad.addColorStop(0.75, hexA(DEEP, 0.35))
    grad.addColorStop(1, hexA(DEEP, 0))
    g.fillStyle = grad
    g.beginPath()
    g.arc(0, 0, ro, 0, Math.PI * 2)
    g.arc(0, 0, ri, 0, Math.PI * 2, true)
    g.fill()
    paintStreams(g, ri, ro, Math.round(220 + rs * 1.5), r)
    g.globalCompositeOperation = 'lighter'
    g.strokeStyle = HOT
    g.lineWidth = rs * 0.05
    g.globalAlpha = 0.9
    g.beginPath()
    g.arc(0, 0, ri + rs * 0.03, 0, Math.PI * 2)
    g.stroke()
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
  })
}

/** A luz do lado de trás do disco, dobrada por cima e por baixo da sombra. */
function makeHalo(rs: number, r: () => number): Sprite {
  const ro = rs * HALO_OUT
  return makeSprite(-ro, -ro, ro * 2, ro * 2, 1, (g) => {
    const grad = g.createRadialGradient(0, 0, rs, 0, 0, ro)
    grad.addColorStop(0, hexA(HOT, 1))
    grad.addColorStop(0.12, hexA('#ffc36b', 0.85))
    grad.addColorStop(0.45, hexA(EMBER, 0.35))
    grad.addColorStop(1, hexA(DEEP, 0))
    g.fillStyle = grad
    g.beginPath()
    g.arc(0, 0, ro, 0, Math.PI * 2)
    g.arc(0, 0, rs, 0, Math.PI * 2, true)
    g.fill()
    paintStreams(g, rs * 1.04, ro, 90, r)
  })
}

/** Brilho redondo de raio 1, com queda suave (desenhado em 256 px). */
function makeBloom(color: string): Sprite {
  return makeSprite(-1, -1, 2, 2, 128, (g) => {
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    const stops = [0, 1, 0.08, 0.75, 0.2, 0.4, 0.38, 0.17, 0.6, 0.06, 0.8, 0.018, 1, 0]
    for (let i = 0; i < stops.length; i += 2) {
      grad.addColorStop(stops[i], hexA(i === 0 ? '#ffffff' : color, stops[i + 1]))
    }
    g.fillStyle = grad
    g.fillRect(-1, -1, 2, 2)
  })
}

/** Anel de Einstein: fino, irregular, feito de imagens de estrelas esticadas na tangente. */
function makeRing(rs: number, r: () => number): Sprite {
  const R = rs * 1.6
  const ro = R * 1.25
  return makeSprite(-ro, -ro, ro * 2, ro * 2, 1, (g) => {
    g.globalCompositeOperation = 'lighter'
    g.lineCap = 'round'
    g.strokeStyle = PALE
    g.globalAlpha = 0.18
    g.lineWidth = rs * 0.05
    g.beginPath()
    g.arc(0, 0, R, 0, Math.PI * 2)
    g.stroke()
    for (let i = 0; i < 46; i++) {
      const a = r() * Math.PI * 2
      const rad = R * (0.94 + r() * 0.14)
      g.strokeStyle = STAR_COLORS[Math.floor(r() * STAR_COLORS.length)]
      g.globalAlpha = 0.25 + r() * 0.7
      g.lineWidth = 0.6 + r() * rs * 0.025
      g.beginPath()
      g.arc(0, 0, rad, a, a + 0.06 + r() ** 2 * 0.7)
      g.stroke()
    }
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
  })
}

/** Jato para cima a partir de (0, 0): fino, com nós de luz, abrindo na ponta. */
function makeJet(rs: number, len: number, r: () => number): Sprite {
  const wide = rs * 0.7
  return makeSprite(-wide, -len, wide * 2, len, 1, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, -len)
    grad.addColorStop(0, hexA('#ffffff', 1))
    grad.addColorStop(0.05, hexA(PALE, 0.8))
    grad.addColorStop(0.28, hexA(INDIGO, 0.35))
    grad.addColorStop(0.65, hexA(DEEP, 0.12))
    grad.addColorStop(1, hexA(DEEP, 0))
    g.fillStyle = grad
    g.globalCompositeOperation = 'lighter'
    for (const k of [1, 0.45, 0.16]) {
      g.globalAlpha = k === 1 ? 0.25 : k < 0.2 ? 0.45 : 0.35
      g.beginPath()
      g.moveTo(-rs * 0.06 * k, 0)
      g.quadraticCurveTo(-wide * k * 0.4, -len * 0.5, -wide * k, -len)
      g.lineTo(wide * k, -len)
      g.quadraticCurveTo(wide * k * 0.4, -len * 0.5, rs * 0.06 * k, 0)
      g.fill()
    }
    for (let i = 0; i < 14; i++) {
      const y = -len * r() ** 1.4
      const spread = rs * 0.05 + (-y / len) * wide * 0.35
      g.globalAlpha = 0.25 + r() * 0.5
      g.drawImage(glow(PALE), -spread, y - spread * 1.6, spread * 2, spread * 3.2)
    }
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
  })
}

/** Carimba um brilho de raio `r` (somando luz, se a cena já estiver em 'lighter'). */
export function bloom(
  ctx: CanvasRenderingContext2D,
  sp: Sprite,
  x: number,
  y: number,
  r: number,
  alpha: number
): void {
  if (alpha <= 0.002 || r <= 0.5 || !sp.canvas) return
  ctx.globalAlpha = Math.min(1, alpha)
  ctx.drawImage(sp.canvas, x - r, y - r, r * 2, r * 2)
  ctx.globalAlpha = 1
}

export function makeVoidArt(st: VoidStage, r: () => number, c0: CanvasRenderingContext2D): VoidArt {
  const space = c0.createRadialGradient(st.cx, st.ny, 0, st.cx, st.ny, st.reach)
  space.addColorStop(0, '#0e0c26')
  space.addColorStop(0.45, '#07061a')
  space.addColorStop(1, '#010104')
  return {
    far: starTile(Math.round(560 * Math.max(1, st.unit)), 520, 0, r),
    near: starTile(Math.round(430 * Math.max(1, st.unit)), 46, 16, r),
    disk: makeDisk(st.rs, r),
    halo: makeHalo(st.rs, r),
    ring: makeRing(st.rs, r),
    jet: makeJet(st.rs, st.reach * 1.1, r),
    white: makeBloom('#ffffff'),
    pale: makeBloom(PALE),
    hot: makeBloom(ORANGE),
    indigo: makeBloom(INDIGO),
    space
  }
}
