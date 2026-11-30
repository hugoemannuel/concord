import { SIZE, CX, CY, TAU, hexToRgba } from './core.js'

export const RING_R = 96.5

/** Gradiente metálico 3D com especular e sombra chanfrada. */
export function metalGrad(ctx, x0, y0, x1, y1, light, mid, dark) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, light)
  g.addColorStop(0.26, mid)
  g.addColorStop(0.54, dark)
  g.addColorStop(0.82, mid)
  g.addColorStop(1, light)
  return g
}

/** Executa função de desenho espelhada horizontalmente em torno de CX. */
export function drawSymmetric(ctx, drawHalf) {
  drawHalf(ctx, 1)
  ctx.save()
  ctx.translate(CX, CY)
  ctx.scale(-1, 1)
  ctx.translate(-CX, -CY)
  drawHalf(ctx, -1)
  ctx.restore()
}

/** Aura radial volumétrica atrás do brasão. */
export function drawAuraHalo(ctx, { color, innerR = 84, outerR = 124, alpha = 0.48 }) {
  ctx.save()
  const g = ctx.createRadialGradient(CX, CY, innerR, CX, CY, outerR)
  g.addColorStop(0, hexToRgba(color, 0))
  g.addColorStop(0.32, hexToRgba(color, alpha * 0.9))
  g.addColorStop(0.68, hexToRgba(color, alpha * 0.42))
  g.addColorStop(1, hexToRgba(color, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(CX, CY, outerR, 0, TAU)
  ctx.fill()
  ctx.restore()
}

/** Névoa pintada em camadas com nuvens suaves e fitas de energia em loop perfeito. */
export function drawPaintedMist(ctx, ph, {
  primary,
  secondary,
  count = 7,
  baseR = 97,
  spread = 16,
  alpha = 0.5
}) {
  ctx.save()
  // Nuvens radiais difusas por trás do metal
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + Math.sin(ph + i) * 0.14
    const r = baseR + 4 + Math.cos(ph + i * 1.4) * (spread * 0.32)
    const mx = CX + Math.cos(a) * Math.min(r, 118)
    const my = CY + Math.sin(a) * Math.min(r, 118)
    const col = i % 2 === 0 ? primary : secondary
    const rad = 22 + (i % 3) * 5
    const g = ctx.createRadialGradient(mx, my, 2, mx, my, rad)
    g.addColorStop(0, hexToRgba(col, alpha * 0.62))
    g.addColorStop(0.55, hexToRgba(col, alpha * 0.24))
    g.addColorStop(1, hexToRgba(col, 0))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(mx, my, rad, 0, TAU)
    ctx.fill()
  }

  // Fitas luminosas estilizadas curvando ao redor do anel
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < count; i++) {
    const startA = (i / count) * TAU + Math.sin(ph + i * 0.8) * 0.16
    const span = 0.9 + (i % 2) * 0.35
    const midA = startA + span * 0.5
    const endA = startA + span
    const rMid = Math.min(baseR + spread * (0.68 + 0.28 * Math.sin(ph + i)), 122)
    const x0 = CX + Math.cos(startA) * (baseR - 3)
    const y0 = CY + Math.sin(startA) * (baseR - 3)
    const cx1 = CX + Math.cos(midA) * rMid
    const cy1 = CY + Math.sin(midA) * rMid
    const x1 = CX + Math.cos(endA) * (baseR + 3)
    const y1 = CY + Math.sin(endA) * (baseR + 3)
    const col = i % 2 === 0 ? primary : secondary
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, hexToRgba(col, 0))
    g.addColorStop(0.45, hexToRgba(col, alpha * 0.85))
    g.addColorStop(1, hexToRgba(col, 0))
    ctx.strokeStyle = g
    ctx.lineCap = 'round'
    ctx.lineWidth = 6.5 + (i % 3) * 2.5
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.quadraticCurveTo(cx1, cy1, x1, y1)
    ctx.stroke()
  }
  ctx.restore()
}

/** Anel metálico 3D escalonado estilo LoL (lábio escuro, canaleta côncava, filete especular e sombra interna). */
export function drawBeveledRing(ctx, {
  r = RING_R,
  width = 10,
  light = '#fde68a',
  mid = '#d97706',
  dark = '#451a03',
  rimHighlight = '#ffffff',
  outline = '#09090b',
  rivets = 0,
  notches = 0,
  glowColor = null,
  glowAlpha = 0.35
}) {
  ctx.save()
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'
  ctx.lineWidth = 4
  ctx.beginPath(); ctx.arc(CX, CY, r - width * 0.56, 0, TAU); ctx.stroke()
  if (glowColor) { ctx.shadowColor = hexToRgba(glowColor, glowAlpha); ctx.shadowBlur = 12 }
  ctx.strokeStyle = outline; ctx.lineWidth = width + 4.2
  ctx.beginPath(); ctx.arc(CX, CY, r, 0, TAU); ctx.stroke()
  ctx.shadowBlur = 0
  ctx.strokeStyle = metalGrad(ctx, CX - r, CY - r, CX + r, CY + r, light, mid, dark)
  ctx.lineWidth = width
  ctx.beginPath(); ctx.arc(CX, CY, r, 0, TAU); ctx.stroke()
  ctx.strokeStyle = hexToRgba(dark, 0.72); ctx.lineWidth = width * 0.28
  ctx.beginPath(); ctx.arc(CX, CY, r - width * 0.08, 0, TAU); ctx.stroke()
  ctx.strokeStyle = hexToRgba(light, 0.72); ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.arc(CX, CY, r - width * 0.34, 0, TAU); ctx.stroke()
  ctx.strokeStyle = hexToRgba(rimHighlight, 0.78); ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.arc(CX, CY, r + width * 0.3, -Math.PI * 0.88, Math.PI * 0.14); ctx.stroke()

  if (notches > 0) {
    for (let i = 0; i < notches; i++) {
      const a = (i / notches) * TAU - Math.PI / 2
      ctx.save()
      ctx.translate(CX, CY)
      ctx.rotate(a)
      ctx.strokeStyle = outline
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.moveTo(r - width * 0.44, 0)
      ctx.lineTo(r + width * 0.44, 0)
      ctx.stroke()
      ctx.strokeStyle = hexToRgba(light, 0.65)
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(r - width * 0.38, 1.3)
      ctx.lineTo(r + width * 0.38, 1.3)
      ctx.stroke()
      ctx.restore()
    }
  }

  if (rivets > 0) {
    for (let i = 0; i < rivets; i++) {
      const a = (i / rivets) * TAU - Math.PI / 2
      const rx = CX + Math.cos(a) * r
      const ry = CY + Math.sin(a) * r
      ctx.fillStyle = outline
      ctx.beginPath()
      ctx.arc(rx, ry, 2.5, 0, TAU)
      ctx.fill()
      ctx.fillStyle = light
      ctx.beginPath()
      ctx.arc(rx - 0.4, ry - 0.4, 1.5, 0, TAU)
      ctx.fill()
    }
  }
  ctx.restore()
}

/** Gema facetada (diamond, hex, kite) com facetas e pulso luminoso. */
export function drawFacetedGem(ctx, x, y, rx, ry, {
  light = '#fde68a',
  mid = '#ef4444',
  dark = '#450a0a',
  glow = null,
  shape = 'diamond',
  ph = 0
}) {
  ctx.save()
  ctx.translate(x, y)
  if (glow) {
    ctx.shadowColor = hexToRgba(glow, 0.8)
    ctx.shadowBlur = 9 + 3 * Math.sin(ph)
  }
  ctx.beginPath()
  if (shape === 'hex') {
    ctx.moveTo(0, -ry)
    ctx.lineTo(rx, -ry * 0.42)
    ctx.lineTo(rx, ry * 0.42)
    ctx.lineTo(0, ry)
    ctx.lineTo(-rx, ry * 0.42)
    ctx.lineTo(-rx, -ry * 0.42)
  } else if (shape === 'kite') {
    ctx.moveTo(0, -ry * 0.78)
    ctx.lineTo(rx, -ry * 0.14)
    ctx.lineTo(0, ry * 1.15)
    ctx.lineTo(-rx, -ry * 0.14)
  } else {
    ctx.moveTo(0, -ry)
    ctx.lineTo(rx, 0)
    ctx.lineTo(0, ry)
    ctx.lineTo(-rx, 0)
  }
  ctx.closePath()
  const g = ctx.createLinearGradient(-rx, -ry, rx, ry)
  g.addColorStop(0, light)
  g.addColorStop(0.45, mid)
  g.addColorStop(1, dark)
  ctx.fillStyle = g
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.lineWidth = 1.6
  ctx.strokeStyle = '#09090b'
  ctx.stroke()

  ctx.fillStyle = hexToRgba('#ffffff', 0.52)
  ctx.beginPath()
  ctx.moveTo(0, -ry * 0.8)
  ctx.lineTo(rx * 0.5, -ry * 0.08)
  ctx.lineTo(0, ry * 0.14)
  ctx.lineTo(-rx * 0.5, -ry * 0.08)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Placa hexagonal chanfrada de brasão na base do anel. */
export function drawCrestPlaque(ctx, {
  y = 217,
  halfW = 32,
  halfH = 11.5,
  light = '#fde68a',
  mid = '#b45309',
  dark = '#451a03',
  inner = '#09090b',
  gemMid = null,
  gemLight = '#ffffff',
  wings = true,
  ph = 0
}) {
  ctx.save()
  if (wings) {
    drawSymmetric(ctx, (c) => {
      c.fillStyle = metalGrad(c, CX + halfW - 6, y - 8, CX + halfW + 12, y + 8, light, mid, dark)
      c.strokeStyle = '#09090b'
      c.lineWidth = 1.6
      c.beginPath()
      c.moveTo(CX + halfW - 4, y - 5)
      c.quadraticCurveTo(CX + halfW + 5, y - 6, CX + halfW + 11, y - 10)
      c.lineTo(CX + halfW + 7, y + 6)
      c.lineTo(CX + halfW - 3, y + 6)
      c.closePath()
      c.fill()
      c.stroke()
    })
  }
  const trace = (pad) => {
    const w = halfW + pad
    const h = halfH + pad * 0.85
    const cut = h * 0.72
    ctx.beginPath()
    ctx.moveTo(CX - w + cut, y - h)
    ctx.lineTo(CX + w - cut, y - h)
    ctx.lineTo(CX + w, y)
    ctx.lineTo(CX + w - cut, y + h)
    ctx.lineTo(CX - w + cut, y + h)
    ctx.lineTo(CX - w, y)
    ctx.closePath()
  }
  trace(2.5)
  ctx.fillStyle = '#09090b'
  ctx.fill()
  trace(0.8)
  ctx.fillStyle = metalGrad(ctx, CX - halfW, y - halfH, CX + halfW, y + halfH, light, mid, dark)
  ctx.fill()
  trace(-2.6)
  ctx.fillStyle = inner
  ctx.fill()
  ctx.lineWidth = 1.2
  ctx.strokeStyle = hexToRgba(light, 0.55)
  ctx.stroke()

  for (const sx of [-1, 1]) {
    const dx = CX + sx * (halfW - 6)
    ctx.fillStyle = mid
    ctx.beginPath()
    ctx.moveTo(dx, y - 4)
    ctx.lineTo(dx + 4, y)
    ctx.lineTo(dx, y + 4)
    ctx.lineTo(dx - 4, y)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  if (gemMid) {
    drawFacetedGem(ctx, CX, y, 5.2, 6.4, { light: gemLight, mid: gemMid, dark, glow: gemMid, ph })
  }
  ctx.restore()
}

/** Asa/lâmina curva esculpida com bisel interno rebaixado e crista especular. */
export function drawSculptedWing(ctx, pts, {
  light = '#fde68a',
  mid = '#d97706',
  dark = '#451a03',
  energy = null,
  innerPlate = true,
  ridge = true
}) {
  ctx.save()
  const tracePath = () => {
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i]
      if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3])
      else if (p.length === 6) ctx.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5])
      else ctx.lineTo(p[0], p[1])
    }
    ctx.closePath()
  }
  tracePath()
  const gx = pts[0][0]
  const gy = pts[0][1]
  ctx.fillStyle = metalGrad(ctx, gx - 10, gy - 32, gx + 42, gy + 44, light, mid, dark)
  ctx.fill()
  ctx.lineWidth = 2.1
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#09090b'
  ctx.stroke()

  if (energy || innerPlate) {
    ctx.save()
    tracePath()
    ctx.clip()
    if (energy) {
      const g = ctx.createRadialGradient(gx + 14, gy + 8, 2, gx + 14, gy + 8, 40)
      g.addColorStop(0, hexToRgba('#ffffff', 0.65))
      g.addColorStop(0.36, hexToRgba(energy, 0.82))
      g.addColorStop(1, hexToRgba(energy, 0))
      ctx.fillStyle = g
      ctx.fillRect(0, 0, SIZE, SIZE)
    }
    if (innerPlate) {
      ctx.strokeStyle = hexToRgba(dark, 0.72)
      ctx.lineWidth = 3.2
      ctx.stroke()
    }
    ctx.restore()
  }

  if (ridge) {
    ctx.strokeStyle = hexToRgba(light, 0.78)
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < Math.min(pts.length, 3); i++) {
      const p = pts[i]
      if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3])
      else if (p.length === 6) ctx.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5])
      else ctx.lineTo(p[0], p[1])
    }
    ctx.stroke()
  }
  ctx.restore()
}
