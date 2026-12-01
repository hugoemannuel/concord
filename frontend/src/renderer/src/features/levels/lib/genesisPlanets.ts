import { bake, type Bakery } from './genesisBake'
import { fbm, makeNoise, makeTex, type Noise2, type Tex } from './genesisNoise'
import type { GenesisStage } from './genesisStage'
import { ECLIPSE_FROM, ECLIPSE_TO, eclipseAlpha, TOTALITY_MS } from './genesisTimeline'
import { easeOut, prog, window4 } from './sceneKit'

/**
 * Os planetas do eclipse do marco 90: esferas pintadas pixel a pixel (faixas
 * de gás, luz do sol de um lado, noite do outro, atmosfera na borda) e um
 * anel de gigante gasoso em duas metades (a de trás passa atrás do planeta).
 * Eles atravessam a tela e chegam alinhados com o sol na totalidade.
 */

interface PlanetLook {
  size: number
  a: readonly number[]
  b: readonly number[]
  rim: readonly number[]
  bands: number
}

const LOOKS: readonly PlanetLook[] = [
  { size: 200, a: [236, 196, 140], b: [150, 84, 60], rim: [255, 214, 160], bands: 9 },
  { size: 128, a: [150, 140, 255], b: [70, 40, 150], rim: [190, 200, 255], bands: 4 },
  { size: 96, a: [244, 160, 190], b: [140, 50, 90], rim: [255, 200, 220], bands: 3 }
]

/** Luz vindo de +x (o sol), um pouco de frente. */
const LX = 0.94
const LZ = 0.34

function shadePixel(
  n: Noise2,
  look: PlanetLook,
  nx: number,
  ny: number,
  d: Uint8ClampedArray,
  i: number
): void {
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
  const lit = Math.max(0, nx * LX + nz * LZ)
  const band = fbm(n, ny * look.bands + 0.6 * fbm(n, nx * 2, ny * 6, 2), nx * 0.6, 3)
  const k = Math.min(1, Math.max(0, band * 1.6 - 0.3))
  const day = 0.05 + 1.05 * lit ** 0.8
  const rim = Math.max(0, 1 - nz) ** 3 * (0.4 + lit)
  for (let c = 0; c < 3; c++) {
    d[i + c] = (look.a[c] * k + look.b[c] * (1 - k)) * day + look.rim[c] * rim * 0.9
  }
  d[i + 3] = 255
}

function paintPlanet(bakery: Bakery, r: () => number, look: PlanetLook): Tex | null {
  const n = makeNoise(r)
  const m = look.size / 2
  return bake(bakery, makeTex(look.size, look.size), (y, d, w) => {
    const ny = (y + 0.5 - m) / (m - 1)
    for (let x = 0; x < w; x++) {
      const nx = (x + 0.5 - m) / (m - 1)
      if (nx * nx + ny * ny <= 1) shadePixel(n, look, nx, ny, d, (y * w + x) * 4)
    }
  })
}

/** Metade do anel (de trás: y < 0; da frente: y > 0), já inclinada. */
function paintRing(front: boolean): Tex | null {
  const W = 640
  const H = 220
  const tex = makeTex(W, H)
  if (!tex) return null
  const g = tex.g
  g.save()
  g.beginPath()
  g.rect(0, front ? H / 2 : 0, W, H / 2)
  g.clip()
  g.translate(W / 2, H / 2)
  g.scale(1, 0.28)
  const bands: [number, number, string][] = [
    [190, 7, 'rgba(255,228,180,.55)'],
    [205, 10, 'rgba(240,190,140,.42)'],
    [222, 4, 'rgba(255,240,210,.6)'],
    [240, 14, 'rgba(200,150,120,.32)'],
    [262, 6, 'rgba(255,220,190,.4)'],
    [282, 9, 'rgba(180,130,170,.25)']
  ]
  for (const [rad, wid, col] of bands) {
    g.strokeStyle = col
    g.lineWidth = wid
    g.beginPath()
    g.arc(0, 0, rad, 0, Math.PI * 2)
    g.stroke()
  }
  g.restore()
  return tex
}

export interface Planets {
  spheres: (Tex | null)[]
  ringBack: Tex | null
  ringFront: Tex | null
}

export function makePlanets(r: () => number, bakery: Bakery): Planets {
  return {
    spheres: LOOKS.map((l) => paintPlanet(bakery, r, l)),
    ringBack: paintRing(false),
    ringFront: paintRing(true)
  }
}

/** Onde cada planeta para na totalidade (ao longo da linha do eclipse) e o raio, em fração do lado menor. */
const SLOTS = [
  { s: -0.68, rad: 0.14, depth: 1.8 },
  { s: -0.36, rad: 0.05, depth: 1.1 },
  { s: 0.44, rad: 0.032, depth: 0.8 }
] as const

/** Direção da linha do eclipse (de baixo à esquerda para cima à direita). */
const LINE = -0.42

function drawSphere(
  ctx: CanvasRenderingContext2D,
  pl: Planets,
  i: number,
  x: number,
  y: number,
  rad: number,
  toSun: number,
  alpha: number,
  dark: number
): void {
  const sp = pl.spheres[i]
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(toSun)
  ctx.globalAlpha = alpha
  const ringed = i === 0
  const rw = rad * 2.5
  if (ringed && pl.ringBack)
    ctx.drawImage(pl.ringBack.canvas, -rw, -rw * 0.34375, rw * 2, rw * 0.6875)
  if (sp) ctx.drawImage(sp.canvas, -rad, -rad, rad * 2, rad * 2)
  else {
    ctx.fillStyle = '#1a1030'
    ctx.beginPath()
    ctx.arc(0, 0, rad, 0, Math.PI * 2)
    ctx.fill()
  }
  if (dark > 0) {
    // Na totalidade o sol some: o planeta vira silhueta com a borda acesa pela coroa.
    ctx.globalAlpha = alpha * dark
    ctx.fillStyle = '#05030c'
    ctx.beginPath()
    ctx.arc(-rad * 0.06, 0, rad * 0.97, 0, Math.PI * 2)
    ctx.fill()
  }
  if (ringed && pl.ringFront) {
    ctx.globalAlpha = alpha * (1 - 0.6 * dark)
    ctx.drawImage(pl.ringFront.canvas, -rw, -rw * 0.34375, rw * 2, rw * 0.6875)
  }
  ctx.restore()
}

/** Os planetas entram de baixo à esquerda e param alinhados com o sol na totalidade. */
export function drawPlanets(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  pl: Planets,
  t: number
): void {
  const a = eclipseAlpha(t)
  if (a <= 0.002) return
  const arrive = 1 - easeOut(prog(t, ECLIPSE_FROM - 100, TOTALITY_MS))
  const drift = prog(t, TOTALITY_MS, ECLIPSE_TO)
  const dark =
    0.75 * window4(t, TOTALITY_MS - 300, TOTALITY_MS - 40, TOTALITY_MS + 200, TOTALITY_MS + 500)
  const c = Math.cos(LINE)
  const sn = Math.sin(LINE)
  for (let i = 0; i < SLOTS.length; i++) {
    const sl = SLOTS[i]
    const s =
      (sl.s - 1.5 * arrive * sl.depth + Math.sign(sl.s) * 1.2 * drift * drift * sl.depth) * st.min
    const x = st.cx + c * s
    const y = st.ny + sn * s
    const toSun = Math.atan2(st.ny - y, st.cx - x)
    drawSphere(ctx, pl, i, x, y, sl.rad * st.min, toSun, a, dark)
  }
  ctx.globalAlpha = 1
}
