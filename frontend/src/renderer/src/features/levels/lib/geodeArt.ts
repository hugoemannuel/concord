import { paintCluster, paintCrystal, TONES, type CrystalTone } from './geodeCrystal'
import type { GeodeStage } from './geodeStage'
import { rng } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'

/**
 * Peças pré-desenhadas do geodo do marco 50 (uma vez, na montagem): a parede
 * do fundo forrada de cristais apagados, as paredes laterais em duas
 * profundidades (a da frente borrada), o chão em bacia, os aglomerados da
 * erupção e a estalactite.
 */

export interface GeodeArt {
  /** Parede do fundo (tela inteira de largura, repete na vertical). */
  back: Sprite
  /** Paredes laterais (lado esquerdo; o direito é o mesmo espelhado): meio e frente. */
  walls: Sprite[]
  /** Aglomerados que explodem do chão (apontando para cima, base em 0,0). */
  clusters: Sprite[]
  /** Tamanho de referência dos aglomerados (px). */
  clusterSize: number
  /** Estalactite pendurada (ponta para baixo, base em 0,0). */
  spike: Sprite
  /** Chão do geodo em bacia (do `floor` até o pé da tela). */
  floor: Sprite
  /** Riscos de velocidade (textura que corre na queda). */
  streaks: Sprite
}

const DIM: readonly CrystalTone[] = [TONES[0], TONES[0], TONES[1]]
const LIT: readonly CrystalTone[] = [TONES[0], TONES[1], TONES[2]]

/** Paredes laterais: largura (fração da tela), escala dos cristais, borrão e resolução. */
const WALLS = [
  { w: 0.34, size: 1, tones: LIT, blur: 0, res: 0.8 },
  { w: 0.3, size: 2, tones: DIM, blur: 6, res: 0.4 }
] as const

/** Altura de uma volta das paredes (repetem na vertical sem emenda). */
export const wallSpan = (st: GeodeStage): number => st.h * 1.25

/** Pinta `paint` em y e uma volta acima e abaixo (a repetição não tem emenda). */
function wrapped(H: number, r: () => number, paint: (y: number, rr: () => number) => void): void {
  const seed = Math.floor(r() * 1e9)
  for (const dy of [-H, 0, H]) paint(dy, rng(seed))
}

/** Rocha da parede: faixa irregular, escura, com a borda de dentro acesa. */
function paintRock(g: CanvasRenderingContext2D, W: number, H: number, r: () => number): void {
  const rock = g.createLinearGradient(0, 0, W * 0.4, 0)
  rock.addColorStop(0, '#07020f')
  rock.addColorStop(0.8, '#1a0832')
  rock.addColorStop(1, '#3b1066')
  g.fillStyle = rock
  g.beginPath()
  g.moveTo(0, 0)
  const steps = 14
  for (let i = 0; i <= steps; i++) {
    const y = (i / steps) * H
    const bump = i === 0 || i === steps ? 0.22 : 0.14 + r() * 0.16
    g.lineTo(W * bump, y)
  }
  g.lineTo(0, H)
  g.closePath()
  g.fill()
}

/** Largura da faixa de uma parede (cabe o maior aglomerado sem cortar). */
const wallW = (st: GeodeStage, spec: (typeof WALLS)[number]): number =>
  Math.max(st.w * spec.w, 120 * st.unit * spec.size * 1.9)

function paintWall(
  g: CanvasRenderingContext2D,
  st: GeodeStage,
  spec: (typeof WALLS)[number],
  r: () => number
): void {
  const W = wallW(st, spec)
  const H = wallSpan(st)
  paintRock(g, W, H, r)
  if (spec.blur > 0) g.filter = `blur(${spec.blur * st.unit}px)`
  const size = 120 * st.unit * spec.size
  const n = Math.ceil(H / (size * 0.3))
  for (let i = 0; i < n; i++) {
    const y = (i + r() * 0.7) * (H / n)
    const x = W * (0.08 + r() * 0.12)
    const ang = Math.PI / 2 + (r() - 0.5) * 1.6
    const k = 4 + Math.floor(r() * 5)
    const s = size * (0.6 + r() * 0.6)
    wrapped(H, r, (dy, rr) => paintCluster(g, x, y + dy, ang, 1.3, k, s, rr, spec.tones))
  }
  g.filter = 'none'
  // A borda de dentro da faixa some aos poucos (sem corte reto).
  const edge = g.createLinearGradient(W * 0.72, 0, W, 0)
  edge.addColorStop(0, 'rgba(0,0,0,0)')
  edge.addColorStop(1, 'rgba(0,0,0,1)')
  g.globalCompositeOperation = 'destination-out'
  g.fillStyle = edge
  g.fillRect(W * 0.72, 0, W * 0.28 + 1, H)
  g.globalCompositeOperation = 'source-over'
}

/** Manchas grandes e suaves na rocha (claras e escuras), para a parede não ficar chapada. */
function paintMottle(g: CanvasRenderingContext2D, W: number, H: number, r: () => number): void {
  const spots = ['#3b0f6b', '#05010a', '#4a1180', '#0a0214', '#5b1a7a']
  for (let i = 0; i < 26; i++) {
    const x = r() * W
    const y = r() * H
    const rad = (0.08 + r() * 0.16) * Math.max(W, H)
    const grad = g.createRadialGradient(x, y, 0, x, y, rad)
    grad.addColorStop(0, spots[i % spots.length])
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.globalAlpha = 0.3
    g.fillStyle = grad
    for (const dy of [-H, 0, H]) {
      g.translate(0, dy)
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
      g.translate(0, -dy)
    }
  }
  g.globalAlpha = 1
}

/** Parede do fundo: rocha manchada e pontinhos drusos. */
function paintBack(g: CanvasRenderingContext2D, st: GeodeStage, r: () => number): void {
  const H = wallSpan(st)
  paintMottle(g, st.w, H, r)
  const colors = ['#a855f7', '#c084fc', '#7c3aed', '#f0abfc', '#e0f2fe']
  for (let i = 0; i < 1100; i++) {
    g.globalAlpha = 0.1 + r() * 0.5
    g.fillStyle = colors[i % colors.length]
    const s = 0.6 + r() * 1.5
    g.fillRect(r() * st.w, r() * H, s, s)
  }
  g.globalAlpha = 1
}

/** Riscos verticais finos (luz passando rápido), repetem na vertical. */
function paintStreaks(g: CanvasRenderingContext2D, st: GeodeStage, r: () => number): void {
  const H = wallSpan(st)
  const colors = ['#e9d5ff', '#f0abfc', '#c084fc', '#e0f2fe']
  for (let i = 0; i < 46; i++) {
    const x = st.w * (0.12 + r() * 0.76)
    const len = H * (0.05 + r() * 0.2)
    const y = r() * H
    g.globalAlpha = 0.15 + r() * 0.5
    g.fillStyle = colors[i % colors.length]
    const wd = (0.6 + r() * 1.8) * st.unit
    for (const dy of [-H, 0, H]) g.fillRect(x, y + dy, wd, len)
  }
  g.globalAlpha = 1
}

function clusterSprite(size: number, r: () => number): Sprite {
  return makeSprite(-size * 1.1, -size * 1.3, size * 2.2, size * 1.4, 0.75, (g) => {
    paintCluster(g, 0, 0, 0, 1.6, 6, size * 0.8, r, [TONES[1], TONES[1], TONES[2]])
    paintCrystal(g, size * 0.04, 0, (r() - 0.5) * 0.3, size * 1.2, size * 0.34, TONES[2], true)
    paintCluster(g, 0, size * 0.02, 0, 2.4, 4, size * 0.5, r, [TONES[2]])
  })
}

function spikeSprite(st: GeodeStage, r: () => number): Sprite {
  const s = 150 * st.unit
  return makeSprite(-s * 0.6, -s * 0.1, s * 1.2, s * 1.2, 0.8, (g) => {
    paintCluster(g, 0, 0, Math.PI, 0.8, 6, s, r, LIT)
  })
}

/** Chão em bacia: rocha escura e cristais apontando para dentro, acesos pela luz do meio. */
function paintFloor(g: CanvasRenderingContext2D, st: GeodeStage, top: number, r: () => number): void {
  const grad = g.createLinearGradient(0, top, 0, st.h)
  grad.addColorStop(0, '#2a0b4a')
  grad.addColorStop(0.3, '#12041f')
  grad.addColorStop(1, '#05010b')
  g.fillStyle = grad
  const bowl = (x: number): number => top + (st.h - top) * 0.55 * ((x - st.cx) / (st.w * 0.6)) ** 2
  g.beginPath()
  g.moveTo(0, bowl(0))
  for (let x = 0; x <= st.w; x += st.w / 24) g.lineTo(x, bowl(x) + (r() - 0.5) * 8 * st.unit)
  g.lineTo(st.w, st.h)
  g.lineTo(0, st.h)
  g.closePath()
  g.fill()
  // Três fileiras: as de trás pequenas e apagadas, as da frente grandes.
  for (let row = 0; row < 3; row++) {
    const n = Math.ceil(st.w / ((30 + row * 26) * st.unit))
    for (let i = 0; i < n; i++) {
      const x = r() * st.w
      const lean = ((x - st.cx) / st.w) * -1.1
      const near = 1 - Math.abs(x - st.cx) / (st.w * 0.7)
      const tones = near > 0.5 && row < 2 ? LIT : DIM
      const y = bowl(x) + (row * 0.16 + r() * 0.08) * (st.h - top)
      const size = (22 + row * 30 + r() * 30) * st.unit
      paintCluster(g, x, y, lean, 1.5, 4 + row, size, r, tones)
    }
  }
}

export function makeGeodeArt(st: GeodeStage, r: () => number): GeodeArt {
  const clusterSize = 120 * st.unit * 2.2
  const top = st.floor - st.h * 0.1
  return {
    back: makeSprite(0, 0, st.w, wallSpan(st), 0.45, (g) => paintBack(g, st, r)),
    walls: WALLS.map((spec) =>
      makeSprite(0, 0, wallW(st, spec), wallSpan(st), spec.res, (g) =>
        paintWall(g, st, spec, r)
      )
    ),
    clusters: [0, 1, 2].map(() => clusterSprite(clusterSize, r)),
    clusterSize,
    spike: spikeSprite(st, r),
    streaks: makeSprite(0, 0, st.w, wallSpan(st), 0.35, (g) => paintStreaks(g, st, r)),
    floor: makeSprite(0, top - st.h * 0.2, st.w, st.h * 1.2 - top, 0.8, (g) =>
      paintFloor(g, st, top, r)
    )
  }
}
