import { flare } from './genesisFlare'
import { makeNoise, makeTex, type Tex } from './genesisNoise'
import type { GenesisStage } from './genesisStage'
import { coronaAt, eclipseAlpha, moonAt, TOTALITY_MS } from './genesisTimeline'
import { clamp01, drawGlow, prog, sparkle, window4 } from './sceneKit'

/**
 * O eclipse total do marco 90: o sol nasce no centro (onde os feixes das
 * constelações batem), a lua desliza por cima, a coroa salta em filamentos na
 * totalidade e o "anel de diamante" estoura num ponto (impacto 3).
 */

const CORONA = 560
/** Raio do disco do sol dentro da peça da coroa. */
const SR = 112

export interface Eclipse {
  corona: Tex | null
  /** Disco do sol (escurece na borda), criado uma vez em coordenadas locais. */
  disc: CanvasGradient
  rad: number
}

/** Leque de luz achatado apontando para fora (as "serpentinas" largas da coroa). */
function streamer(
  g: CanvasRenderingContext2D,
  m: number,
  a: number,
  len: number,
  width: number,
  color: string,
  alpha: number
): void {
  g.save()
  g.translate(m, m)
  g.rotate(a)
  g.translate(SR + len * 0.35, 0)
  g.scale(1, width / len)
  drawGlow(g, color, 0, 0, len * 0.6, alpha)
  g.restore()
}

/** Ângulo perto de um dos dois lóbulos da coroa (o "equador" do sol), com espalhamento. */
const lobe = (r: () => number, spread: number): number =>
  (r() < 0.5 ? 0.25 : Math.PI + 0.25) + (r() + r() - 1) * spread

/**
 * Coroa: miolo branco, serpentinas largas concentradas em dois lóbulos (de
 * tamanhos bem diferentes), fiapos finos e curtos por toda a volta e
 * protuberâncias rosadas na borda.
 */
function paintCorona(r: () => number): Tex | null {
  const tex = makeTex(CORONA, CORONA)
  if (!tex) return null
  const g = tex.g
  const m = CORONA / 2
  const n = makeNoise(r)
  g.globalCompositeOperation = 'lighter'
  drawGlow(g, '#fde68a', m, m, SR * 2.2, 0.35)
  drawGlow(g, '#ffffff', m, m, SR * 1.42, 0.8)
  for (let i = 0; i < 11; i++) {
    const len = SR * (0.5 + r() ** 1.6 * 1.6)
    streamer(
      g,
      m,
      lobe(r, 0.9),
      len,
      SR * (0.25 + r() * 0.35),
      i % 3 ? '#fff4d6' : '#fbcfe8',
      0.28 + 0.25 * r()
    )
  }
  g.lineCap = 'round'
  for (let i = 0; i < 260; i++) {
    const a = i < 120 ? lobe(r, 1.1) : r() * Math.PI * 2
    const len = SR * (0.06 + r() ** 3 * 0.7 * (0.5 + n(Math.cos(a) * 3 + 4, Math.sin(a) * 3)))
    const bend = (r() - 0.5) * 0.25
    g.globalAlpha = 0.05 + 0.2 * r()
    g.strokeStyle = r() < 0.8 ? '#fff7e0' : '#fbcfe8'
    g.lineWidth = 0.6 + r() * 1.8
    g.beginPath()
    g.moveTo(m + Math.cos(a) * SR * 0.98, m + Math.sin(a) * SR * 0.98)
    g.quadraticCurveTo(
      m + Math.cos(a + bend * 0.4) * (SR + len * 0.55),
      m + Math.sin(a + bend * 0.4) * (SR + len * 0.55),
      m + Math.cos(a + bend) * (SR + len),
      m + Math.sin(a + bend) * (SR + len)
    )
    g.stroke()
  }
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2
    const span = 0.05 + r() * 0.07
    g.globalAlpha = 0.6
    g.strokeStyle = '#f472b6'
    g.lineWidth = 3 + r() * 3
    g.beginPath()
    g.arc(
      m + Math.cos(a) * SR * 1.02,
      m + Math.sin(a) * SR * 1.02,
      SR * span,
      a + Math.PI * 0.95,
      a + Math.PI * 2.05
    )
    g.stroke()
    drawGlow(
      g,
      '#db2777',
      m + Math.cos(a) * SR * 1.04,
      m + Math.sin(a) * SR * 1.04,
      SR * span * 1.6,
      0.5
    )
  }
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
  return tex
}

export function makeEclipse(
  st: GenesisStage,
  r: () => number,
  c0: CanvasRenderingContext2D
): Eclipse {
  const rad = st.min * 0.12
  const disc = c0.createRadialGradient(0, 0, 0, 0, 0, rad)
  disc.addColorStop(0, '#fffdf2')
  disc.addColorStop(0.7, '#ffe9a8')
  disc.addColorStop(0.92, '#fbbf24')
  disc.addColorStop(1, '#f59e0b')
  return { corona: paintCorona(r), disc, rad }
}

/** Onde está o centro da lua agora, relativo ao sol (escreve em out). */
export function moonOffset(t: number, rad: number, out: { x: number; y: number }): void {
  const u = moonAt(t)
  out.x = u * rad * 2.6
  out.y = -u * rad * 0.55
}

const moon = { x: 0, y: 0 }

/** Onde fica o anel de diamante: a última fresta do sol, do lado oposto à lua. */
export function diamondPoint(st: GenesisStage, ec: Eclipse, out: { x: number; y: number }): void {
  out.x = st.cx + ec.rad * 0.97
  out.y = st.ny - ec.rad * 0.21
}

const bead = { x: 0, y: 0 }

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  ec: Eclipse,
  t: number
): void {
  const grow = prog(t, TOTALITY_MS - 260, TOTALITY_MS)
  const burst = window4(t, TOTALITY_MS - 10, TOTALITY_MS + 30, TOTALITY_MS + 120, TOTALITY_MS + 520)
  if (grow <= 0 || burst + (1 - prog(t, TOTALITY_MS, TOTALITY_MS + 60)) <= 0) return
  diamondPoint(st, ec, bead)
  const k = Math.max(grow * (1 - prog(t, TOTALITY_MS, TOTALITY_MS + 60)), burst)
  const u = st.unit
  drawGlow(ctx, '#fde68a', bead.x, bead.y, (40 + 260 * burst) * u, 0.9 * k)
  drawGlow(ctx, '#ffffff', bead.x, bead.y, (14 + 60 * burst) * u, k)
  // Reflexo de lente: risco horizontal comprido e cruz de difração.
  ctx.save()
  ctx.translate(bead.x, bead.y)
  ctx.scale(1, 0.035)
  drawGlow(ctx, '#fff1c4', 0, 0, (160 + 900 * burst) * u, 0.75 * k)
  ctx.restore()
  flare(ctx, '#ffffff', bead.x, bead.y, (60 + 260 * burst) * u, k, 0.08)
  flare(ctx, '#fde68a', bead.x, bead.y, (40 + 160 * burst) * u, 0.8 * k, Math.PI / 4 + 0.08)
  sparkle(ctx, bead.x, bead.y, (8 + 10 * burst) * u, '#ffffff', k, 0.08)
}

export function drawEclipse(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  ec: Eclipse,
  t: number
): void {
  const a = eclipseAlpha(t)
  if (a <= 0.002) return
  const corona = coronaAt(t)
  // A coroa salta na totalidade e respira.
  const leap =
    1 + 0.65 * window4(t, TOTALITY_MS - 20, TOTALITY_MS + 90, TOTALITY_MS + 160, TOTALITY_MS + 600)
  moonOffset(t, ec.rad, moon)
  const cover = clamp01(1 - Math.hypot(moon.x, moon.y) / (ec.rad * 2))
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#fbbf24', st.cx, st.ny, ec.rad * (5 - 2.5 * cover), a * (0.7 - 0.5 * cover))
  if (ec.corona && corona > 0) {
    const s = (ec.rad / SR) * leap
    ctx.save()
    ctx.translate(st.cx, st.ny)
    ctx.rotate(t * 0.00012)
    ctx.globalAlpha = clamp01(corona * a)
    ctx.drawImage(ec.corona.canvas, (-CORONA / 2) * s, (-CORONA / 2) * s, CORONA * s, CORONA * s)
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'source-over'
  // O sol só aparece fora da lua (recorte), e a lua é sempre opaca sobre ele.
  ctx.save()
  ctx.translate(st.cx, st.ny)
  ctx.beginPath()
  ctx.rect(-ec.rad * 1.2, -ec.rad * 1.2, ec.rad * 2.4, ec.rad * 2.4)
  ctx.arc(moon.x, moon.y, ec.rad * 1.03, 0, Math.PI * 2)
  ctx.clip('evenodd')
  ctx.globalAlpha = a
  ctx.fillStyle = ec.disc
  ctx.beginPath()
  ctx.arc(0, 0, ec.rad, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.translate(st.cx, st.ny)
  ctx.globalAlpha = a * 0.92
  ctx.fillStyle = '#020108'
  ctx.beginPath()
  ctx.arc(moon.x, moon.y, ec.rad * 1.03, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.globalCompositeOperation = 'lighter'
  drawDiamond(ctx, st, ec, t)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
