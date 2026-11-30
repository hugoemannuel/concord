import { CX, CY, TAU, hexToRgba } from './core.js'
import { metalGrad, drawSymmetric } from './crest_core.js'

/** Mandíbula óssea curva esculpida com dentes chanfrados mordendo o anel. */
export function drawBoneJaw(ctx, y, dir, {
  width = 30,
  toothCount = 4,
  light = '#fef3c7',
  mid = '#d6d3d1',
  dark = '#57534e'
}) {
  ctx.save()
  // Arco de osso da mandíbula atrás dos dentes
  ctx.beginPath()
  ctx.moveTo(CX - width, y - dir * 2)
  ctx.quadraticCurveTo(CX, y - dir * 13, CX + width, y - dir * 2)
  ctx.quadraticCurveTo(CX, y - dir * 3, CX - width, y - dir * 2)
  ctx.closePath()
  ctx.fillStyle = metalGrad(ctx, CX - width, y - 10, CX + width, y + 10, light, mid, dark)
  ctx.fill()
  ctx.lineWidth = 1.6
  ctx.strokeStyle = '#09090b'
  ctx.stroke()

  // Dentes curvos pontiagudos sobrepostos
  for (let i = 0; i < toothCount; i++) {
    const t = toothCount === 1 ? 0 : (i / (toothCount - 1)) * 2 - 1
    const tx = CX + t * (width * 0.72)
    const centerFactor = 1 - Math.abs(t) * 0.28
    const th = (14.5 * centerFactor) * dir
    const tw = 4.6 * centerFactor
    ctx.beginPath()
    ctx.moveTo(tx - tw, y - dir * 1.5)
    ctx.quadraticCurveTo(tx + t * 2, y + th * 0.58, tx + t * 1.4, y + th)
    ctx.quadraticCurveTo(tx + tw * 0.85, y + th * 0.42, tx + tw, y - dir * 1.5)
    ctx.closePath()
    ctx.fillStyle = metalGrad(ctx, tx - tw, y, tx + tw, y + th, '#ffffff', light, dark)
    ctx.fill()
    ctx.lineWidth = 1.4
    ctx.strokeStyle = '#09090b'
    ctx.stroke()
  }
  ctx.restore()
}

export { drawBoneJaw as drawBoneFangs }

/** Tentáculo abissal longo em S com espiral fechada na ponta, brilho e ventosas. */
export function drawCurlingTentacle(ctx, pts, {
  w0 = 15,
  cLight = '#6ee7b7',
  cMid = '#10b981',
  cDark = '#064e3b'
}) {
  ctx.save()
  const n = pts.length - 1
  const steps = n * 8
  const sample = []
  const evalCatmull = (t) => {
    const s = Math.min(t * n, n - 0.0001)
    const idx = Math.floor(s)
    const u = s - idx
    const p0 = pts[Math.max(0, idx - 1)]
    const p1 = pts[idx]
    const p2 = pts[Math.min(n, idx + 1)]
    const p3 = pts[Math.min(n, idx + 2)]
    const u2 = u * u
    const u3 = u2 * u
    const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * u + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3)
    const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3)
    return [x, y]
  }
  const poly = []
  for (let i = 0; i <= steps; i++) poly.push(evalCatmull(i / steps))

  const left = []
  const right = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const [x, y] = poly[i]
    const prev = poly[Math.max(0, i - 1)]
    const next = poly[Math.min(steps, i + 1)]
    const dx = next[0] - prev[0]
    const dy = next[1] - prev[1]
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const hw = Math.max(1.1, (w0 * 0.55) * (1 - t * 0.87))
    sample.push([x, y, nx, ny, hw])
    left.push([x + nx * hw, y + ny * hw])
    right.push([x - nx * hw, y - ny * hw])
  }

  ctx.beginPath()
  ctx.moveTo(left[0][0], left[0][1])
  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1])
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1])
  ctx.closePath()
  ctx.fillStyle = cMid
  ctx.fill()
  ctx.lineJoin = 'round'
  ctx.lineWidth = 3.2
  ctx.strokeStyle = '#09090b'
  ctx.stroke()
  ctx.lineWidth = 1.4
  ctx.strokeStyle = cDark
  ctx.stroke()

  ctx.strokeStyle = cLight
  ctx.lineWidth = Math.max(1.4, w0 * 0.22)
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i < sample.length - 2; i++) {
    const [x, y] = sample[i]
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()

  for (let i = 4; i < sample.length - 4; i += 4) {
    const [x, y, nx, ny, hw] = sample[i]
    const sx = x - nx * (hw * 0.45)
    const sy = y - ny * (hw * 0.45)
    ctx.fillStyle = cDark
    ctx.beginPath()
    ctx.arc(sx, sy, Math.max(1.4, hw * 0.34), 0, TAU)
    ctx.fill()
    ctx.fillStyle = cLight
    ctx.beginPath()
    ctx.arc(sx - 0.3, sy - 0.3, Math.max(0.8, hw * 0.16), 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

/** Voluta barroca em espiral dourada/metálica para ombreiras reais e góticas. */
export function drawVoluteScroll(ctx, x, y, r, flipX = 1, { light, mid, dark }) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(flipX, 1)
  ctx.lineCap = 'round'
  const drawSpiral = (col, lw) => {
    ctx.strokeStyle = col
    ctx.lineWidth = lw
    ctx.beginPath()
    for (let i = 0; i <= 26; i++) {
      const u = i / 26
      const a = u * Math.PI * 2.55
      const rad = r * (1 - u * 0.78)
      const px = Math.cos(a) * rad
      const py = Math.sin(a) * rad
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.stroke()
  }
  drawSpiral('#09090b', r * 0.56 + 2.6)
  drawSpiral(dark, r * 0.52)
  drawSpiral(mid, r * 0.36)
  drawSpiral(light, r * 0.14)
  ctx.restore()
}

/** Asa de armadura com lâminas/penas curvadas saindo radialmente para fora do anel. */
export function drawRibbedFeatherWing(ctx, startAngle, endAngle, innerR, maxOutR, ribCount, {
  light, mid, dark, energy = null, sweepDir = -1
}) {
  ctx.save()
  const span = endAngle - startAngle
  for (let i = 0; i < ribCount; i++) {
    const u0 = i / ribCount
    const u1 = (i + 1.05) / ribCount
    const a0 = startAngle + u0 * span
    const a1 = startAngle + u1 * span
    const aTip = a0 + sweepDir * 0.22
    const arch = Math.sin(((u0 + u1) * 0.5) * Math.PI)
    const tipR = Math.min(115, innerR + 12 + (maxOutR - innerR) * (0.38 + 0.62 * arch))

    const p0 = [CX + Math.cos(a0) * innerR, CY + Math.sin(a0) * innerR]
    const p1 = [CX + Math.cos(a1) * (innerR + 2), CY + Math.sin(a1) * (innerR + 2)]
    const pTip = [CX + Math.cos(aTip) * tipR, CY + Math.sin(aTip) * tipR]
    const midR = innerR + (tipR - innerR) * 0.56
    const pCtrl = [CX + Math.cos((a0 + aTip) * 0.5 - sweepDir * 0.06) * midR, CY + Math.sin((a0 + aTip) * 0.5 - sweepDir * 0.06) * midR]

    ctx.beginPath()
    ctx.moveTo(p0[0], p0[1])
    ctx.quadraticCurveTo(pCtrl[0], pCtrl[1], pTip[0], pTip[1])
    ctx.quadraticCurveTo(CX + Math.cos(a1 + sweepDir * 0.08) * midR, CY + Math.sin(a1 + sweepDir * 0.08) * midR, p1[0], p1[1])
    ctx.closePath()

    ctx.fillStyle = metalGrad(ctx, p0[0], p0[1], pTip[0], pTip[1], light, mid, dark)
    ctx.fill()
    ctx.lineWidth = 1.8
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#09090b'
    ctx.stroke()

    if (energy) {
      ctx.strokeStyle = hexToRgba(energy, 0.72)
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(p0[0], p0[1])
      ctx.quadraticCurveTo(pCtrl[0], pCtrl[1], pTip[0], pTip[1])
      ctx.stroke()
    }
    ctx.strokeStyle = hexToRgba(light, 0.8)
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(p0[0], p0[1])
    ctx.quadraticCurveTo(pCtrl[0], pCtrl[1], pTip[0], pTip[1])
    ctx.stroke()
  }
  ctx.restore()
}

/** Canhão pirata 3D de Águas de Sentina voltado para frente/lados. */
export function drawCannon(ctx, x, y, angle, { light = '#cbd5e1', mid = '#64748b', dark = '#1e293b', glow = '#10b981' }) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  // Corpo do canhão
  ctx.beginPath()
  ctx.moveTo(-7, -14)
  ctx.lineTo(7, -14)
  ctx.lineTo(10, 6)
  ctx.lineTo(-10, 6)
  ctx.closePath()
  ctx.fillStyle = metalGrad(ctx, -9, -12, 9, 8, light, mid, dark)
  ctx.fill()
  ctx.lineWidth = 1.8
  ctx.strokeStyle = '#09090b'
  ctx.stroke()
  // Anel frontal + boca escura com brilho esmeralda
  ctx.fillStyle = metalGrad(ctx, -9, 2, 9, 10, light, mid, dark)
  ctx.beginPath()
  ctx.ellipse(0, 6, 9.5, 4.5, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#050507'
  ctx.beginPath()
  ctx.ellipse(0, 6, 5.5, 2.7, 0, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = hexToRgba(glow, 0.75)
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.restore()
}

/** Borla de seda com conta dourada pendente sob a placa. */
export function drawSilkTassel(ctx, x, y, len, sway, { color = '#dc2626', dark = '#7f1d1d', gold = '#facc15' }) {
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.moveTo(-2.5, 2)
  ctx.lineTo(2.5, 2)
  ctx.quadraticCurveTo(6 + sway, len * 0.65, 6.5 + sway, len)
  ctx.lineTo(-4.5 + sway, len)
  ctx.quadraticCurveTo(-4 + sway * 0.4, len * 0.65, -2.5, 2)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.lineWidth = 1.3
  ctx.strokeStyle = dark
  ctx.stroke()

  ctx.strokeStyle = hexToRgba('#fda4af', 0.45)
  ctx.lineWidth = 1
  for (const fx of [-1.5, 0.8, 3]) {
    ctx.beginPath()
    ctx.moveTo(0, 4)
    ctx.lineTo(fx + sway, len - 1)
    ctx.stroke()
  }
  ctx.fillStyle = gold
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(0, 1, 3.2, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

/** Centelha brilhante de 4 pontas. */
export function drawEnergySpark(ctx, x, y, r, color, alpha = 0.9) {
  ctx.save()
  ctx.translate(x, y)
  ctx.globalCompositeOperation = 'lighter'
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.5)
  g.addColorStop(0, hexToRgba('#ffffff', alpha))
  g.addColorStop(0.42, hexToRgba(color, alpha * 0.78))
  g.addColorStop(1, hexToRgba(color, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r * 1.5, 0, TAU)
  ctx.fill()

  ctx.fillStyle = hexToRgba('#ffffff', alpha)
  ctx.beginPath()
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    ctx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.2), Math.sin(a + Math.PI / 4) * (r * 0.2))
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}
