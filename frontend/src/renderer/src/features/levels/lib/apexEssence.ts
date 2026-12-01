import type { ApexBakery } from './apexBake'
import { colossusPath, leviathanPath, phoenixPath } from './apexCreatures'
import { TONES, type WorldTone } from './apexPalette'
import { makePiece, paintLater, type Piece } from './apexPaint'
import { STREAM_FROM } from './apexTimeline'
import { paintSpiral } from './apexWorldsLight'
import { starPath } from './sceneKit'

/**
 * As essências que saem de cada mundo na convergência, feitas de luz: a
 * moeda, a onda dourada, a folha, o leviatã, o colosso, a fênix, o diamante,
 * o anel do buraco negro e a galáxia. Silhuetas cheias na cor clara do marco,
 * com brilho na cor dele (peças de 1 unidade de raio).
 */

const SHAPES: ((g: CanvasRenderingContext2D) => void)[] = [
  (g) => {
    g.arc(0, 0, 0.55, 0, Math.PI * 2)
    g.moveTo(0, 0)
    starPath(g, 0, 0, 0.36, -Math.PI / 2)
  },
  (g) => {
    g.ellipse(0, 0, 0.8, 0.3, 0, 0, Math.PI * 2)
    g.ellipse(0, 0, 0.62, 0.2, 0, 0, Math.PI * 2, true)
  },
  (g) => {
    g.moveTo(-0.7, 0.5)
    g.quadraticCurveTo(-0.6, -0.5, 0.75, -0.6)
    g.quadraticCurveTo(0.45, 0.45, -0.7, 0.5)
  },
  (g) => leviathanPath(g, 1.7, 0.6),
  (g) => colossusPath(g, 1.5),
  (g) => phoenixPath(g, 0.8),
  (g) => {
    g.moveTo(-0.7, -0.15)
    g.lineTo(-0.4, -0.5)
    g.lineTo(0.4, -0.5)
    g.lineTo(0.7, -0.15)
    g.lineTo(0, 0.7)
    g.closePath()
  },
  (g) => {
    g.ellipse(0, 0, 0.85, 0.32, -0.25, 0, Math.PI * 2)
    g.moveTo(0.3, 0)
    g.arc(0, 0, 0.3, 0, Math.PI * 2, true)
  },
  () => {}
]

function paintEssence(g: CanvasRenderingContext2D, i: number, tone: WorldTone, res: number): void {
  if (i === 8) {
    g.save()
    g.scale(1, 0.6)
    paintSpiral(g, 0.95, 77)
    g.restore()
    return
  }
  g.shadowColor = tone.color
  g.shadowBlur = 0.18 * res
  g.fillStyle = tone.light
  g.beginPath()
  SHAPES[i](g)
  g.fill('evenodd')
  g.shadowBlur = 0.05 * res
  g.shadowColor = '#ffffff'
  g.globalAlpha = 0.6
  g.fill('evenodd')
  g.globalAlpha = 1
  g.shadowBlur = 0
}

export function makeEssences(bakery: ApexBakery): Piece[] {
  return TONES.map((tone, i) => {
    const p = makePiece(2.4, 2.4, 200)
    paintLater(bakery, STREAM_FROM - 300, p, (g) => paintEssence(g, i, tone, p.res))
    return p
  })
}
