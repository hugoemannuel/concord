import { makeSprite, type Sprite } from './sceneSprite'
import type { TideStage } from './tideStage'

/**
 * Peças pré-desenhadas do impacto do marco 40: o bloco de espuma que voa
 * contra a câmera, a cortina de bolhas da passagem para o fundo do mar e a
 * lâmina de água que escorre na "lente".
 */

const TAU = Math.PI * 2

export interface CrashArt {
  /** Bloco de espuma (raio ~1). */
  chunk: Sprite
  /** Cortina de bolhas do tamanho da tela (meia resolução). */
  curtain: Sprite
  /** Lâmina de água (largura 1, altura 4). */
  sheet: Sprite
}

/** Bloco irregular de espuma: lóbulos brancos, sombra azul e bolhinhas. */
function paintChunk(g: CanvasRenderingContext2D, r: () => number): void {
  const lobes: number[] = []
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + r() * 0.4
    const d = 0.35 + r() * 0.35
    lobes.push(Math.cos(a) * d, Math.sin(a) * d, 0.3 + r() * 0.3)
  }
  for (const [color, dy] of [
    ['rgba(96,165,250,.55)', 0.08],
    ['rgba(240,248,255,.96)', 0]
  ] as const) {
    g.fillStyle = color
    g.beginPath()
    g.arc(0, dy, 0.45, 0, TAU)
    for (let i = 0; i < lobes.length; i += 3) {
      g.moveTo(lobes[i] + lobes[i + 2], lobes[i + 1] + dy)
      g.arc(lobes[i], lobes[i + 1] + dy, lobes[i + 2], 0, TAU)
    }
    g.fill()
  }
  g.strokeStyle = 'rgba(59,130,246,.45)'
  g.lineWidth = 0.025
  g.beginPath()
  for (let i = 0; i < 14; i++) {
    const x = (r() - 0.5) * 1.1
    const y = (r() - 0.5) * 1.1
    const rad = 0.03 + r() * 0.07
    g.moveTo(x + rad, y)
    g.arc(x, y, rad, 0, TAU)
  }
  g.stroke()
}

/** Bolhas de todos os tamanhos, mais densas embaixo (a cortina sobe). */
function paintCurtain(g: CanvasRenderingContext2D, st: TideStage, r: () => number): void {
  const n = Math.round((st.w * st.h) / 1500)
  g.lineWidth = 1.4 * st.unit
  for (let pass = 0; pass < 2; pass++) {
    g.strokeStyle = pass === 0 ? 'rgba(191,219,254,.55)' : 'rgba(255,255,255,.85)'
    g.beginPath()
    for (let i = 0; i < n / 2; i++) {
      const y = st.h * (1 - r() ** 1.6)
      const x = r() * st.w
      const rad = (2 + r() ** 3 * 22) * st.unit
      g.moveTo(x + rad, y)
      g.arc(x, y, rad, 0, TAU)
    }
    g.stroke()
  }
  g.fillStyle = 'rgba(255,255,255,.8)'
  g.beginPath()
  for (let i = 0; i < n / 3; i++) {
    const x = r() * st.w
    const y = st.h * (1 - r() ** 1.4)
    const rad = (0.8 + r() * 2.2) * st.unit
    g.moveTo(x + rad, y)
    g.arc(x, y, rad, 0, TAU)
  }
  g.fill()
}

/** Lâmina de água na lente: faixa ondulada quase transparente, borda clara e gota na ponta. */
function paintSheet(g: CanvasRenderingContext2D): void {
  const body = g.createLinearGradient(-0.5, 0, 0.5, 0)
  body.addColorStop(0, 'rgba(191,219,254,0)')
  body.addColorStop(0.2, 'rgba(191,219,254,.22)')
  body.addColorStop(0.5, 'rgba(219,234,254,.08)')
  body.addColorStop(0.8, 'rgba(191,219,254,.26)')
  body.addColorStop(1, 'rgba(191,219,254,0)')
  g.fillStyle = body
  g.beginPath()
  g.moveTo(-0.45, 0)
  g.bezierCurveTo(-0.6, 1.4, -0.25, 2.6, -0.35, 3.7)
  g.quadraticCurveTo(0, 4.05, 0.35, 3.7)
  g.bezierCurveTo(0.25, 2.6, 0.6, 1.4, 0.45, 0)
  g.closePath()
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,.7)'
  g.lineWidth = 0.05
  g.beginPath()
  g.moveTo(-0.3, 0.2)
  g.bezierCurveTo(-0.45, 1.4, -0.12, 2.6, -0.22, 3.6)
  g.stroke()
}

export function makeCrashArt(st: TideStage, r: () => number): CrashArt {
  return {
    chunk: makeSprite(-1.05, -1.05, 2.1, 2.1, 70, (g) => paintChunk(g, r)),
    curtain: makeSprite(0, 0, st.w, st.h, 0.5, (g) => paintCurtain(g, st, r)),
    sheet: makeSprite(-0.65, 0, 1.3, 4.1, 40, paintSheet)
  }
}
