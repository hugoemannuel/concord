// Molduras de Natal que vestem a cabeça do avatar: gorro do Papai Noel e
// galhadas de rena (com guizo embaixo).
import { CX, TAU, pt } from './core.js'
import {
  CONTORNO, arcPoints, drawHollySprig, drawJingleBell, strokePolyline, twinkle
} from './natal_enfeites.js'

const PELO = ['#94a3b8', '#e2e8f0', '#ffffff']

/** Bolinhas felpudas: contorno, sombra e pelo branco, com tufos de textura. */
function drawFur(ctx, puffs) {
  ctx.save()
  ctx.fillStyle = CONTORNO
  for (const [x, y, r] of puffs) {
    ctx.beginPath()
    ctx.arc(x, y, r + 2.4, 0, TAU)
    ctx.fill()
  }
  for (let layer = 0; layer < PELO.length; layer++) {
    ctx.fillStyle = PELO[layer]
    const dy = [1.6, 0.4, -0.9][layer]
    const shrink = [0, 0.6, 1.9][layer]
    for (const [x, y, r] of puffs) {
      ctx.beginPath()
      ctx.arc(x - (layer === 2 ? 0.6 : 0), y + dy, Math.max(1, r - shrink), 0, TAU)
      ctx.fill()
    }
  }
  ctx.strokeStyle = 'rgba(148,163,184,0.55)'
  ctx.lineWidth = 1
  ctx.lineCap = 'round'
  for (const [x, y, r] of puffs) {
    if (r < 5) continue
    ctx.beginPath()
    ctx.arc(x + r * 0.2, y + r * 0.15, r * 0.55, 0.3, 1.5)
    ctx.stroke()
  }
  ctx.restore()
}

/** Pontos da barra felpuda: segue uma curva suave por cima da cabeça. */
function bandPuffs(rng) {
  const puffs = []
  const n = 22
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const x = 42 + u * 154
    const y = (1 - u) * (1 - u) * 68 + 2 * u * (1 - u) * 30 + u * u * 64
    for (const off of [-5, 4]) {
      puffs.push([x + (rng() - 0.5) * 3, y + off + (rng() - 0.5) * 2.5, 6.6 + rng() * 2.4])
    }
  }
  return puffs
}

function hatBodyPath(ctx, tip) {
  const [tx, ty] = tip
  ctx.beginPath()
  ctx.moveTo(48, 62)
  ctx.bezierCurveTo(50, 28, 88, 5, 132, 4)
  ctx.bezierCurveTo(170, 3, 198, 10, tx - 12, ty - 46)
  ctx.bezierCurveTo(tx - 2, ty - 36, tx + 3, ty - 18, tx, ty)
  ctx.bezierCurveTo(tx - 6, ty - 18, tx - 16, ty - 32, tx - 34, ty - 36)
  ctx.lineTo(194, 60)
  ctx.closePath()
}

function drawHatBody(ctx, tip) {
  hatBodyPath(ctx, tip)
  const g = ctx.createLinearGradient(60, 4, 200, 70)
  g.addColorStop(0, '#f87171')
  g.addColorStop(0.35, '#dc2626')
  g.addColorStop(0.75, '#b91c1c')
  g.addColorStop(1, '#7f1d1d')
  ctx.fillStyle = g
  ctx.fill()
  ctx.save()
  ctx.clip()
  // Brilho de veludo na copa e sombra embaixo da dobra
  const shine = ctx.createRadialGradient(108, 18, 2, 108, 22, 46)
  shine.addColorStop(0, 'rgba(254,202,202,0.75)')
  shine.addColorStop(1, 'rgba(254,202,202,0)')
  ctx.fillStyle = shine
  ctx.fillRect(40, 0, 160, 70)
  const [tx, ty] = tip
  ctx.fillStyle = 'rgba(69,10,10,0.5)'
  ctx.beginPath()
  ctx.moveTo(tx - 34, ty - 36)
  ctx.bezierCurveTo(tx - 20, ty - 38, tx - 6, ty - 26, tx, ty)
  ctx.bezierCurveTo(tx - 6, ty - 18, tx - 16, ty - 32, tx - 34, ty - 36)
  ctx.lineTo(194, 64)
  ctx.lineTo(178, 44)
  ctx.closePath()
  ctx.fill()
  // Vinco da dobra
  ctx.strokeStyle = 'rgba(69,10,10,0.55)'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(160, 12)
  ctx.quadraticCurveTo(182, 20, tx - 32, ty - 36)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.32)'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(62, 40)
  ctx.bezierCurveTo(70, 22, 96, 11, 128, 10)
  ctx.stroke()
  ctx.restore()
  hatBodyPath(ctx, tip)
  ctx.strokeStyle = CONTORNO
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  ctx.stroke()
}

function pompomPuffs(x, y) {
  const puffs = [[x, y, 11]]
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + 0.3
    puffs.push([x + Math.cos(a) * 6.2, y + Math.sin(a) * 6.2, 6.8])
  }
  return puffs
}

export function drawSantaHat(ctx, preset, phase, rng) {
  const sway = Math.sin(phase)
  const tip = [220 + sway * 2.6, 70 + Math.abs(Math.cos(phase)) * 1.2]
  ctx.save()
  ctx.translate(CX, 60)
  ctx.rotate(-0.05)
  ctx.translate(-CX, -60)
  drawHatBody(ctx, tip)
  drawFur(ctx, bandPuffs(rng))
  drawFur(ctx, pompomPuffs(tip[0] + sway * 1.4, tip[1] + 10))
  ctx.restore()
  twinkle(ctx, 30, 30, 6, phase, 0)
  twinkle(ctx, 204, 14, 5, phase, 2.1)
}

// ── Rena ──

const GALHADA = [
  // Haste principal saindo da cabeça e abrindo para fora
  [[0, 4], [3, -10], [14, -22], [32, -28], [50, -24]],
  // Pontas que sobem da haste
  [[8, -16], [4, -32]],
  [[24, -26], [24, -36]],
  [[40, -27], [50, -35]],
  // Ponta da frente, mais baixa
  [[2, -4], [16, -8]]
]

function strokeAntler(ctx, width, color) {
  ctx.strokeStyle = color
  for (let i = 0; i < GALHADA.length; i++) {
    const line = GALHADA[i]
    ctx.lineWidth = i === 0 ? width : width * 0.72
    ctx.beginPath()
    ctx.moveTo(line[0][0], line[0][1])
    for (let k = 1; k < line.length - 1; k++) {
      const [x, y] = line[k]
      const [nx, ny] = line[k + 1]
      ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2)
    }
    const last = line[line.length - 1]
    ctx.lineTo(last[0], last[1])
    ctx.stroke()
  }
}

function drawAntler(ctx, x, y, side) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(side, 1)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  strokeAntler(ctx, 13.5, '#2b1407')
  const g = ctx.createLinearGradient(0, 0, 40, -40)
  g.addColorStop(0, '#78350f')
  g.addColorStop(0.5, '#a16207')
  g.addColorStop(1, '#ca8a04')
  strokeAntler(ctx, 8.6, g)
  ctx.translate(-0.8, -1.2)
  strokeAntler(ctx, 2.2, 'rgba(254,243,199,0.55)')
  ctx.restore()
}

function drawEar(ctx, x, y, side, wiggle) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(side, 1)
  ctx.rotate(0.5 + wiggle)
  const leaf = (len, w) => {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(len * 0.45, -w, len, 0)
    ctx.quadraticCurveTo(len * 0.45, w, 0, 0)
    ctx.closePath()
  }
  leaf(34, 17)
  ctx.fillStyle = '#92400e'
  ctx.fill()
  ctx.strokeStyle = '#2b1407'
  ctx.lineWidth = 2.6
  ctx.stroke()
  ctx.translate(5, 0)
  leaf(24, 9)
  ctx.fillStyle = '#fca5a5'
  ctx.fill()
  ctx.restore()
}

/** Faixa de veludo em arco (tiara em cima, coleira embaixo). */
function drawBand(ctx, radius, from, to, ribbon) {
  const pts = arcPoints(radius, from, to)
  const line = (w, color) => {
    ctx.strokeStyle = color
    ctx.lineWidth = w
    strokePolyline(ctx, pts)
  }
  ctx.save()
  ctx.lineCap = 'round'
  line(11, CONTORNO)
  line(7.6, ribbon)
  ctx.translate(0, -1.4)
  line(2, 'rgba(255,255,255,0.4)')
  ctx.restore()
}

export function drawReindeer(ctx, preset, phase) {
  const [, , ribbon] = preset.colors
  const wiggle = Math.sin(phase * 2) * 0.05
  const top = -Math.PI / 2
  for (const side of [-1, 1]) {
    const [ex, ey] = pt(top + side * 0.86, 86)
    drawEar(ctx, ex, ey, side, side * wiggle)
  }
  drawBand(ctx, 88, top - 1.02, top + 1.02, ribbon)
  for (const side of [-1, 1]) {
    const [ax, ay] = pt(top + side * 0.46, 87)
    drawAntler(ctx, ax, ay, side)
  }
  drawHollySprig(ctx, CX, 33, 17, 0)
  drawBand(ctx, 101, Math.PI * 0.2, Math.PI * 0.8, ribbon)
  drawJingleBell(ctx, CX, 209, 12, Math.sin(phase) * 0.22)
  twinkle(ctx, CX - 4, 220, 6, phase, 0.6)
}
