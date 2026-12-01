import { makeSprite, type Sprite } from './sceneSprite'
import { paintFace, paintJaw } from './emberFaceArt'

/**
 * Peças do dragão de fogo visto de cima/de baixo, pré-desenhadas uma vez: a
 * asa (membrana escura com ossos incandescentes e rasgos) e a cabeça (cunha
 * com dois pares de chifres e olhos brancos de calor). A cara de frente e a
 * mandíbula ficam em emberFaceArt.
 */

const DARK = '#0d0405'
const RIM = '#7f1d1d'
const VEIN = '#f97316'
const VEIN_HOT = '#fde68a'

export interface DragonArt {
  wing: Sprite
  head: Sprite
  face: Sprite
  jaw: Sprite
}

/** Ossos da asa (ombro na origem, envergadura para +x, membrana para -y). */
const WRIST = [150, 30] as const
const TIPS = [
  [420, 4],
  [380, -70],
  [312, -134],
  [220, -166]
] as const

function wingOutline(g: CanvasRenderingContext2D): void {
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(WRIST[0], WRIST[1])
  g.lineTo(TIPS[0][0], TIPS[0][1])
  let prev: readonly [number, number] = TIPS[0]
  for (let i = 1; i < TIPS.length; i++) {
    const tip = TIPS[i]
    const mx = (prev[0] + tip[0]) / 2
    const my = (prev[1] + tip[1]) / 2
    // Recorte da membrana entre os dedos, puxado para o pulso, com uma ponta no meio.
    g.quadraticCurveTo(mx + (WRIST[0] - mx) * 0.3, my + (WRIST[1] - my) * 0.3, mx + (WRIST[0] - mx) * 0.22, my + (WRIST[1] - my) * 0.22)
    g.quadraticCurveTo(mx + (WRIST[0] - mx) * 0.3, my + (WRIST[1] - my) * 0.3, tip[0], tip[1])
    prev = tip
  }
  g.quadraticCurveTo(110, -120, 0, -58)
  g.closePath()
}

function strokeBones(g: CanvasRenderingContext2D, width: number, color: string): void {
  g.strokeStyle = color
  g.lineWidth = width
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(WRIST[0], WRIST[1])
  for (const tip of TIPS) {
    g.moveTo(WRIST[0], WRIST[1])
    g.quadraticCurveTo((WRIST[0] + tip[0]) / 2, (WRIST[1] + tip[1]) / 2 + 10, tip[0], tip[1])
  }
  g.stroke()
}

function paintWing(g: CanvasRenderingContext2D, r: () => number): void {
  wingOutline(g)
  const grad = g.createRadialGradient(WRIST[0], WRIST[1], 10, WRIST[0], WRIST[1], 320)
  grad.addColorStop(0, '#3a0e0b')
  grad.addColorStop(0.5, '#1a0607')
  grad.addColorStop(1, '#2e0a0a')
  g.fillStyle = grad
  g.fill()
  g.strokeStyle = RIM
  g.lineWidth = 2.5
  g.stroke()
  // Rasgos na membrana (furos que deixam passar o fundo).
  g.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 6; i++) {
    g.beginPath()
    g.ellipse(170 + r() * 180, -40 - r() * 90, 4 + r() * 10, 2 + r() * 5, r() * 3, 0, Math.PI * 2)
    g.fill()
  }
  g.globalCompositeOperation = 'lighter'
  // Veias de lava pela membrana.
  g.lineCap = 'round'
  for (let i = 0; i < 22; i++) {
    let x = WRIST[0] + (r() - 0.4) * 80
    let y = WRIST[1] - 10 - r() * 50
    g.beginPath()
    g.moveTo(x, y)
    const dir = -0.1 - r() * 1.8
    for (let k = 0; k < 6; k++) {
      x += Math.cos(dir + (r() - 0.5) * 0.9) * 24
      y += Math.sin(dir + (r() - 0.5) * 0.9) * 24
      g.lineTo(x, y)
    }
    g.strokeStyle = i % 4 === 0 ? '#c2410c' : '#5c1010'
    g.lineWidth = 1
    g.stroke()
  }
  strokeBones(g, 12, 'rgba(127,29,29,.45)')
  strokeBones(g, 3.5, '#c2410c')
  strokeBones(g, 1, VEIN_HOT)
  g.globalCompositeOperation = 'source-over'
  g.fillStyle = DARK
  g.beginPath()
  g.moveTo(WRIST[0] - 6, WRIST[1])
  g.lineTo(WRIST[0] + 4, WRIST[1] + 28)
  g.lineTo(WRIST[0] + 10, WRIST[1] - 2)
  g.fill()
}

/** Cabeça vista de cima (focinho para +x, pescoço em x = 0). */
function paintHead(g: CanvasRenderingContext2D): void {
  g.fillStyle = '#160506'
  g.strokeStyle = RIM
  g.lineWidth = 2
  for (const s of [1, -1]) {
    // Dois pares de chifres varrendo para trás.
    g.beginPath()
    g.moveTo(28, s * 14)
    g.quadraticCurveTo(-20, s * 40, -84, s * 52)
    g.quadraticCurveTo(-24, s * 26, 10, s * 6)
    g.closePath()
    g.fill()
    g.stroke()
    g.beginPath()
    g.moveTo(14, s * 18)
    g.quadraticCurveTo(-8, s * 34, -46, s * 36)
    g.lineTo(2, s * 12)
    g.closePath()
    g.fill()
    g.stroke()
  }
  g.beginPath()
  g.moveTo(-6, 0)
  g.lineTo(0, -20)
  g.lineTo(46, -26)
  g.lineTo(104, -11)
  g.quadraticCurveTo(132, -4, 134, 0)
  g.quadraticCurveTo(132, 4, 104, 11)
  g.lineTo(46, 26)
  g.lineTo(0, 20)
  g.closePath()
  g.fill()
  g.stroke()
  g.globalCompositeOperation = 'lighter'
  g.strokeStyle = VEIN
  g.lineWidth = 2.2
  g.beginPath()
  g.moveTo(-4, 0)
  g.lineTo(30, 1)
  g.lineTo(60, -2)
  g.lineTo(118, 0)
  g.moveTo(40, 2)
  g.lineTo(58, 14)
  g.moveTo(44, -1)
  g.lineTo(62, -15)
  g.stroke()
  for (const s of [1, -1]) {
    g.fillStyle = '#ffffff'
    g.shadowColor = VEIN_HOT
    g.shadowBlur = 10
    g.beginPath()
    g.ellipse(70, s * 16, 12, 3.2, s * 0.25, 0, Math.PI * 2)
    g.fill()
    g.shadowBlur = 0
    g.fillStyle = VEIN
    g.beginPath()
    g.arc(124, s * 4, 2.5, 0, Math.PI * 2)
    g.fill()
  }
  g.globalCompositeOperation = 'source-over'
}

/** Largura de referência da cara de frente (unidades da peça). */
export const FACE_W = 640

export function makeDragonArt(w: number, r: () => number): DragonArt {
  // A cara chega a ocupar a tela: resolução pelo tamanho da tela (esticada no fim, sob o fogo).
  const faceRes = Math.min(1.8, Math.max(0.8, w / FACE_W))
  return {
    wing: makeSprite(-14, -180, 450, 226, 2, (g) => paintWing(g, r)),
    head: makeSprite(-92, -60, 232, 120, 2.5, paintHead),
    face: makeSprite(-FACE_W / 2, -330, FACE_W, 480, faceRes, (g) => paintFace(g, r)),
    jaw: makeSprite(-110, -40, 220, 200, faceRes, paintJaw)
  }
}
