import { makeSprite, type Sprite } from './sceneSprite'
import { paintFace, paintFaceGlow, paintJaw } from './emberFaceArt'
import type { EmberTex } from './emberTextures'

/**
 * Peças do dragão de fogo, pré-desenhadas uma vez e sem contorno: a asa
 * (membrana em degradê, acesa por trás pela erupção, com a textura do fogo
 * vazando e ossos escuros), a cabeça vista de cima (pele de rocha, rachadura
 * acesa e olhos de calor) e a cara de frente com a peça de brilho e a
 * mandíbula (emberFaceArt).
 */

export interface DragonArt {
  wing: Sprite
  head: Sprite
  face: Sprite
  /** Rachaduras, olhos e narinas da cara (somada, pulsando). */
  faceGlow: Sprite
  jaw: Sprite
  /** Pele de rocha (padrão) para o corpo enroscado. */
  rock: CanvasPattern | null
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

function bones(g: CanvasRenderingContext2D): void {
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(WRIST[0], WRIST[1])
  for (const tip of TIPS) {
    g.moveTo(WRIST[0], WRIST[1])
    g.quadraticCurveTo((WRIST[0] + tip[0]) / 2, (WRIST[1] + tip[1]) / 2 + 10, tip[0], tip[1])
  }
}

function paintWing(g: CanvasRenderingContext2D, r: () => number, tex: EmberTex): void {
  wingOutline(g)
  const grad = g.createRadialGradient(250, -70, 10, 230, -60, 300)
  grad.addColorStop(0, 'rgba(234,88,12,.95)')
  grad.addColorStop(0.35, '#7c2310')
  grad.addColorStop(0.75, '#2a0909')
  grad.addColorStop(1, '#120405')
  g.fillStyle = grad
  g.fill()
  // A textura do fogo vaza pela membrana fina.
  g.globalCompositeOperation = 'source-atop'
  const fire = g.createPattern(tex.fireTile, 'repeat')
  if (fire) {
    g.globalAlpha = 0.3
    g.fillStyle = fire
    g.fillRect(-20, -180, 460, 230)
    g.globalAlpha = 1
  }
  // Sombra junto dos ossos e da borda (a membrana é mais grossa ali).
  g.lineCap = 'round'
  bones(g)
  g.strokeStyle = 'rgba(10,3,4,.55)'
  g.lineWidth = 30
  g.stroke()
  wingOutline(g)
  g.strokeStyle = 'rgba(8,2,3,.6)'
  g.lineWidth = 8
  g.stroke()
  g.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 6; i++) {
    g.beginPath()
    g.ellipse(170 + r() * 180, -40 - r() * 90, 4 + r() * 10, 2 + r() * 5, r() * 3, 0, Math.PI * 2)
    g.fill()
  }
  g.globalCompositeOperation = 'source-over'
  bones(g)
  g.strokeStyle = '#0d0405'
  g.lineWidth = 9
  g.stroke()
  g.strokeStyle = '#3a130c'
  g.lineWidth = 2
  g.stroke()
  g.fillStyle = '#0d0405'
  g.beginPath()
  g.moveTo(WRIST[0] - 6, WRIST[1])
  g.lineTo(WRIST[0] + 4, WRIST[1] + 28)
  g.lineTo(WRIST[0] + 10, WRIST[1] - 2)
  g.fill()
}

function headPath(g: CanvasRenderingContext2D): void {
  g.beginPath()
  for (const s of [1, -1]) {
    g.moveTo(28, s * 14)
    g.quadraticCurveTo(-20, s * 40, -84, s * 52)
    g.quadraticCurveTo(-24, s * 26, 10, s * 6)
    g.closePath()
    g.moveTo(14, s * 18)
    g.quadraticCurveTo(-8, s * 34, -46, s * 36)
    g.lineTo(2, s * 12)
    g.closePath()
  }
  g.moveTo(-6, 0)
  g.lineTo(0, -20)
  g.lineTo(46, -26)
  g.lineTo(104, -11)
  g.quadraticCurveTo(132, -4, 134, 0)
  g.quadraticCurveTo(132, 4, 104, 11)
  g.lineTo(46, 26)
  g.lineTo(0, 20)
  g.closePath()
}

/** Cabeça vista de cima (focinho para +x, pescoço em x = 0). */
function paintHead(g: CanvasRenderingContext2D, rock: CanvasPattern | null): void {
  headPath(g)
  g.fillStyle = rock ?? '#160506'
  g.fill()
  g.globalCompositeOperation = 'source-atop'
  const lit = g.createLinearGradient(0, -40, 0, 40)
  lit.addColorStop(0, 'rgba(76,29,149,.3)')
  lit.addColorStop(0.5, 'rgba(0,0,0,0)')
  lit.addColorStop(1, 'rgba(234,88,12,.45)')
  g.fillStyle = lit
  g.fillRect(-100, -60, 240, 120)
  g.globalCompositeOperation = 'source-over'
  g.shadowColor = '#ea580c'
  g.shadowBlur = 10
  g.strokeStyle = '#f97316'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(-4, 0)
  g.lineTo(30, 1)
  g.lineTo(60, -2)
  g.lineTo(112, 0)
  g.stroke()
  for (const s of [1, -1]) {
    g.shadowColor = '#fde68a'
    g.shadowBlur = 14
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.ellipse(70, s * 16, 12, 3.2, s * 0.25, 0, Math.PI * 2)
    g.fill()
  }
  g.shadowBlur = 0
}

/** Largura de referência da cara de frente (unidades da peça). */
export const FACE_W = 640

export function makeDragonArt(w: number, r: () => number, tex: EmberTex): DragonArt {
  // A cara chega a ocupar a tela: resolução pelo tamanho da tela (esticada no fim, sob o fogo).
  const faceRes = Math.min(1.6, Math.max(0.8, w / FACE_W))
  const rockIn = (g: CanvasRenderingContext2D): CanvasPattern | null => g.createPattern(tex.rockTile, 'repeat')
  return {
    wing: makeSprite(-14, -180, 450, 226, 1.6, (g) => paintWing(g, r, tex)),
    head: makeSprite(-92, -60, 232, 120, 2.5, (g) => paintHead(g, rockIn(g))),
    face: makeSprite(-FACE_W / 2, -330, FACE_W, 480, faceRes, (g) => paintFace(g, r, rockIn(g))),
    faceGlow: makeSprite(-FACE_W / 2, -330, FACE_W, 480, faceRes * 0.6, paintFaceGlow),
    jaw: makeSprite(-110, -40, 220, 200, faceRes, (g) => paintJaw(g, rockIn(g))),
    rock: tex.rock
  }
}
