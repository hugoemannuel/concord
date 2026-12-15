// Molduras de Natal em volta do avatar: guirlanda, pisca-pisca e bolas de Natal.
import { CX, TAU, pt, hexToRgba, glowOrb } from './core.js'
import {
  CONTORNO, arcPoints, drawBerry, drawBow, drawHollySprig, drawOrnament,
  drawPineBranch, twinkle
} from './natal_enfeites.js'

// ── Guirlanda ──

const FUNDO = Math.PI / 2

export function drawWreath(ctx, preset, phase, rng) {
  const [, berry, gold] = preset.colors
  drawPineBranch(ctx, arcPoints(104, 0, TAU, 1.4), rng, { width: 26 })
  drawPineBranch(ctx, arcPoints(109, 0.3, TAU + 0.3, 2.2), rng, { width: 16, density: 0.7 })
  // Luzinhas douradas miúdas entre os ramos
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16 + 0.12
    if (Math.abs(a - FUNDO) < 0.45) continue
    const [x, y] = pt(a, 104 + (i % 2 ? 7 : -7))
    glowOrb(ctx, x, y, 4.2, '#fffbeb', gold, 0.9)
  }
  for (const a of [-2.55, -1.57, -0.59, 0.55, 2.6]) {
    const [x, y] = pt(a, 105)
    drawHollySprig(ctx, x, y, 15, a + Math.PI / 2)
  }
  for (const a of [-2.06, -1.08, -0.05, 3.15]) {
    const [x, y] = pt(a, 103)
    drawBerry(ctx, x - 3, y + 1, 3.6, berry)
    drawBerry(ctx, x + 3, y + 1.5, 3.6, berry)
    drawBerry(ctx, x, y - 3.4, 3.6, berry)
  }
  drawBow(ctx, CX, 216, 26, ['#fca5a5', berry, '#7f1d1d'])
}

// ── Pisca-pisca ──

const LAMPADAS = 15

function wirePath(ctx, offset) {
  ctx.beginPath()
  for (let k = 0; k <= LAMPADAS; k++) {
    const a = offset + (k * TAU) / LAMPADAS
    const [x, y] = pt(a, 91)
    if (k === 0) {
      ctx.moveTo(x, y)
      continue
    }
    const [cx, cy] = pt(a - TAU / LAMPADAS / 2, 105)
    ctx.quadraticCurveTo(cx, cy, x, y)
  }
}

function drawBulb(ctx, x, y, angle, color, lit) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle - Math.PI / 2)
  // Halo da lâmpada acesa
  if (lit) {
    const halo = ctx.createRadialGradient(0, 13, 6, 0, 13, 13)
    halo.addColorStop(0, hexToRgba(color, 0.6))
    halo.addColorStop(1, hexToRgba(color, 0))
    ctx.fillStyle = halo
    ctx.beginPath()
    ctx.arc(0, 13, 13, 0, TAU)
    ctx.fill()
  }
  // Soquete verde
  ctx.fillStyle = CONTORNO
  ctx.beginPath()
  ctx.roundRect(-4.6, -2, 9.2, 8.6, 2)
  ctx.fill()
  ctx.fillStyle = '#166534'
  ctx.beginPath()
  ctx.roundRect(-3.4, -0.8, 6.8, 6.2, 1.5)
  ctx.fill()
  // Vidro em gota
  const glass = () => {
    ctx.beginPath()
    ctx.moveTo(-4.4, 5)
    ctx.bezierCurveTo(-8.4, 10, -6.4, 19, 0, 22)
    ctx.bezierCurveTo(6.4, 19, 8.4, 10, 4.4, 5)
    ctx.closePath()
  }
  glass()
  ctx.strokeStyle = CONTORNO
  ctx.lineWidth = 2.4
  ctx.stroke()
  const g = ctx.createRadialGradient(-1.5, 11, 0.5, 0, 13, 10)
  g.addColorStop(0, lit ? '#ffffff' : hexToRgba(color, 0.95))
  g.addColorStop(lit ? 0.35 : 0.2, color)
  g.addColorStop(1, lit ? color : '#1f2937')
  ctx.fillStyle = g
  ctx.globalAlpha = lit ? 1 : 0.72
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.beginPath()
  ctx.ellipse(-2.4, 11, 1.3, 3.4, 0.2, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function drawStringLights(ctx, preset, phase) {
  const colors = preset.colors
  const offset = -Math.PI / 2
  const step = Math.floor(((phase / TAU) * 3 + 1e-6) % 3)
  ctx.save()
  ctx.lineCap = 'round'
  wirePath(ctx, offset)
  // Fio único (cada borda extra custa caro no alfa do WebP animado)
  ctx.strokeStyle = '#166534'
  ctx.lineWidth = 3.4
  ctx.stroke()
  ctx.restore()
  for (let k = 0; k < LAMPADAS; k++) {
    const a = offset + (k + 0.5) * (TAU / LAMPADAS)
    const [x, y] = pt(a, 96.5)
    drawBulb(ctx, x, y, a, colors[k % colors.length], (k + step) % 3 !== 0)
  }
}

// ── Bolas de Natal ──

const BOLAS = [
  // [ângulo no ramo, comprimento do fio, raio, dourada?, faixa?]
  [-2.82, 16, 12, false, true],
  [-2.35, 6, 10.5, true, false],
  [-1.92, 1, 11.5, false, false],
  [-1.22, 1, 11.5, true, true],
  [-0.79, 6, 10.5, false, false],
  [-0.32, 16, 12, true, false]
]

export function drawOrnamentBranch(ctx, preset, phase, rng) {
  const [red, gold] = preset.colors
  // Fio dourado fechando o aro por baixo do ramo
  ctx.save()
  ctx.beginPath()
  ctx.arc(CX, 120, 99, 0, TAU)
  ctx.strokeStyle = '#78350f'
  ctx.lineWidth = 4.6
  ctx.stroke()
  ctx.strokeStyle = gold
  ctx.lineWidth = 2.6
  ctx.stroke()
  ctx.restore()
  const hangs = BOLAS.map(([a, len, r, isGold, band], i) => {
    const [x, y] = pt(a, 104)
    const swing = Math.sin(phase + i * 1.3) * 0.1
    const bx = x + Math.sin(swing) * (len + r)
    const by = y + Math.cos(swing) * (len + r) + 4
    return { x, y, bx, by, r, swing, isGold, band }
  })
  ctx.save()
  ctx.strokeStyle = '#fde68a'
  ctx.lineWidth = 1.2
  for (const h of hangs) {
    ctx.beginPath()
    ctx.moveTo(h.x, h.y)
    ctx.lineTo(h.bx, h.by - h.r - 5)
    ctx.stroke()
  }
  ctx.restore()
  drawPineBranch(ctx, arcPoints(104, -Math.PI + 0.2, -0.2, 1.4), rng, { width: 24 })
  drawHollySprig(ctx, CX, 17, 15, 0)
  hangs.forEach((h, i) => {
    ctx.save()
    ctx.translate(h.bx, h.by)
    ctx.rotate(-h.swing)
    const base = h.isGold ? gold : red
    const dark = h.isGold ? '#92400e' : '#7f1d1d'
    drawOrnament(ctx, 0, 0, h.r, base, dark, { band: h.band ? (h.isGold ? '#b91c1c' : '#fbbf24') : '' })
    ctx.restore()
    twinkle(ctx, h.bx + h.r * 0.45, h.by - h.r * 0.5, 4.5, phase * 2, i * 2.1)
  })
}
