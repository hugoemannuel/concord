export const SIZE = 240
export const CX = 120
export const CY = 120
export const R = 96 // Raio do avatar para escala 1.25x (192/240 = 80%)
export const TAU = Math.PI * 2

export function hashStr(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function makeRng(seedStr) {
  let s = hashStr(seedStr) || 1
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function pt(angle, radius) {
  return [CX + Math.cos(angle) * radius, CY + Math.sin(angle) * radius]
}

export function hexToRgba(hex, alpha = 1) {
  if (!hex || hex[0] !== '#') return hex
  const clean = hex.slice(1)
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const num = parseInt(full, 16)
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`
}

/** Arco afilado espesso estilo Discord (até 24-30px no centro, pontas finas). */
export function taperedArc(ctx, startAngle, span, radius, maxThickness, fillStyle, glowColor = '', blur = 0, steps = 30) {
  ctx.save()
  if (glowColor && blur > 0) {
    ctx.shadowColor = glowColor
    ctx.shadowBlur = blur
  }
  ctx.fillStyle = fillStyle
  const outer = []
  const inner = []
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const a = startAngle + span * u
    const profile = Math.sin(u * Math.PI) ** 0.68
    const half = (maxThickness * profile) / 2
    const dr = Math.sin(u * Math.PI * 2) * 2
    outer.push(pt(a, radius + half + dr))
    inner.push(pt(a, radius - half + dr))
  }
  ctx.beginPath()
  outer.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  for (let i = inner.length - 1; i >= 0; i--) {
    ctx.lineTo(inner[i][0], inner[i][1])
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Língua de fogo orgânica em curva S com gradiente em camadas (sem pontas triangulares secas). */
export function drawFlameTongue(ctx, bx, by, dirAngle, length, width, cOuter, cMid, wave = 0.25) {
  ctx.save()
  ctx.translate(bx, by)
  ctx.rotate(dirAngle)
  const tipY = -length
  const w = width * 0.5
  const sway = width * wave

  const grad = ctx.createLinearGradient(0, 6, 0, tipY)
  grad.addColorStop(0, cMid)
  grad.addColorStop(0.5, cOuter)
  grad.addColorStop(1, hexToRgba(cOuter, 0.15))

  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(-w, 4)
  ctx.bezierCurveTo(-w * 1.15, -length * 0.32, sway - w * 0.45, -length * 0.68, sway * 0.65, tipY)
  ctx.bezierCurveTo(sway + w * 0.55, -length * 0.62, w * 1.1, -length * 0.28, w, 4)
  ctx.arc(0, 4, w, 0, Math.PI, false)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Pluma de fumaça volumosa e macia multi-lóbulo (26-38px). */
export function drawSmokePlume(ctx, x, y, radius, angle, cOuter, cMid) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  for (let i = 0; i < 3; i++) {
    const ox = (i - 1) * radius * 0.42
    const oy = -Math.abs(i - 1) * radius * 0.2
    const r = radius * (i === 1 ? 1.05 : 0.78)
    const g = ctx.createRadialGradient(ox, oy, r * 0.1, ox, oy, r)
    g.addColorStop(0, hexToRgba(cMid, 0.75))
    g.addColorStop(0.55, hexToRgba(cOuter, 0.48))
    g.addColorStop(1, hexToRgba(cOuter, 0))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(ox, oy, r, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

export function glowOrb(ctx, x, y, r, coreColor, glowColor, alpha = 1) {
  ctx.save()
  ctx.globalAlpha *= alpha
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, coreColor)
  g.addColorStop(0.38, hexToRgba(glowColor, 0.85))
  g.addColorStop(0.72, hexToRgba(glowColor, 0.35))
  g.addColorStop(1, hexToRgba(glowColor, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function star4(ctx, x, y, r, rot = 0, color = '#fff', alpha = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.globalAlpha *= alpha
  ctx.fillStyle = color
  ctx.beginPath()
  const inner = r * 0.24
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const rad = i % 2 === 0 ? r : inner
    const px = Math.cos(a) * rad
    const py = Math.sin(a) * rad
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export function starFlare(ctx, x, y, r, rot = 0, color = '#a3e635', coreColor = '#ffffff') {
  glowOrb(ctx, x, y, r * 0.95, '#ffffff', color, 0.9)
  ctx.save()
  ctx.shadowColor = color
  ctx.shadowBlur = 14
  star4(ctx, x, y, r, rot, color, 0.96)
  star4(ctx, x, y, r * 0.56, rot, coreColor, 1)
  ctx.restore()
}

export function star5(ctx, x, y, r, rot = 0, color = '#fff') {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2
    const rad = i % 2 === 0 ? r : r * 0.44
    const px = Math.cos(a) * rad
    const py = Math.sin(a) * rad
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export function drawHeart(ctx, x, y, size, rot = 0, color = '#ec4899', shine = true) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, size * 0.36)
  ctx.bezierCurveTo(-size * 0.92, -size * 0.25, -size * 0.45, -size * 0.95, 0, -size * 0.34)
  ctx.bezierCurveTo(size * 0.45, -size * 0.95, size * 0.92, -size * 0.25, 0, size * 0.36)
  ctx.closePath()
  ctx.fill()
  if (shine) {
    ctx.fillStyle = 'rgba(255,255,255,0.48)'
    ctx.beginPath()
    ctx.ellipse(-size * 0.26, -size * 0.3, size * 0.14, size * 0.08, -0.6, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

export function fluffyCloud(ctx, x, y, s, color = '#f8fafc', shade = '#e2e8f0', outline = '') {
  ctx.save()
  ctx.translate(x, y)
  const puffs = [
    [-12 * s, 2 * s, 10 * s],
    [12 * s, 2 * s, 10 * s],
    [-6 * s, -4 * s, 11 * s],
    [6 * s, -4 * s, 11 * s],
    [0, 3 * s, 12 * s]
  ]
  if (outline) {
    ctx.fillStyle = outline
    for (const [px, py, pr] of puffs) {
      ctx.beginPath()
      ctx.arc(px, py, pr + 2.2, 0, TAU)
      ctx.fill()
    }
  }
  ctx.fillStyle = shade
  for (const [px, py, pr] of puffs) {
    ctx.beginPath()
    ctx.arc(px, py + 2.2 * s, pr, 0, TAU)
    ctx.fill()
  }
  ctx.fillStyle = color
  for (const [px, py, pr] of puffs) {
    ctx.beginPath()
    ctx.arc(px, py, pr, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

export function drawRose(ctx, x, y, r, outer, mid, core, rot = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  for (let i = 0; i < 6; i++) {
    ctx.save()
    ctx.rotate((i * TAU) / 6)
    ctx.fillStyle = outer
    ctx.beginPath()
    ctx.ellipse(0, -r * 0.44, r * 0.44, r * 0.52, 0.2, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
  for (let i = 0; i < 5; i++) {
    ctx.save()
    ctx.rotate((i * TAU) / 5 + 0.35)
    ctx.fillStyle = mid
    ctx.beginPath()
    ctx.ellipse(0, -r * 0.26, r * 0.34, r * 0.36, 0.15, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.25, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = outer
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.15, 0.3, Math.PI * 1.65)
  ctx.stroke()
  ctx.restore()
}

export function drawFlower(ctx, x, y, r, petals, c1, c2, rot = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  for (let i = 0; i < petals; i++) {
    ctx.save()
    ctx.rotate((i * TAU) / petals)
    ctx.fillStyle = c1
    ctx.beginPath()
    ctx.ellipse(0, -r * 0.54, r * 0.36, r * 0.52, 0, 0, TAU)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.24)'
    ctx.beginPath()
    ctx.ellipse(0, -r * 0.5, r * 0.16, r * 0.34, 0, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = c2
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.28, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function drawKatana(ctx, x, y, angle, length, blade = '#e2e8f0', edge = '#ffffff', guard = '#fbbf24', hilt = '#1e293b') {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.moveTo(-2, -4.5)
  ctx.quadraticCurveTo(length * 0.5, -8, length + 2, -0.5)
  ctx.lineTo(length - 5, 4.2)
  ctx.quadraticCurveTo(length * 0.5, 0.5, -2, 4)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = blade
  ctx.beginPath()
  ctx.moveTo(0, -3.4)
  ctx.quadraticCurveTo(length * 0.5, -6.8, length, -0.5)
  ctx.lineTo(length - 5, 2.8)
  ctx.quadraticCurveTo(length * 0.5, -1, 0, 2.6)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = edge
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(2, -3.1)
  ctx.quadraticCurveTo(length * 0.5, -6.5, length, -0.5)
  ctx.stroke()
  ctx.fillStyle = guard
  ctx.fillRect(-4, -8, 4.5, 16)
  ctx.fillStyle = hilt
  ctx.fillRect(-24, -3.4, 20, 6.8)
  ctx.fillStyle = guard
  ctx.fillRect(-25, -3.8, 3.2, 7.6)
  ctx.restore()
}

export function drawRing(ctx, radius, width, color, alpha = 1, glow = 0) {
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.strokeStyle = color
  ctx.lineWidth = width
  if (glow > 0) {
    ctx.shadowColor = color
    ctx.shadowBlur = glow
  }
  ctx.beginPath()
  ctx.arc(CX, CY, radius, 0, TAU)
  ctx.stroke()
  ctx.restore()
}

export function drawCrescent(ctx, x, y, r, rot, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(0, 0, r, -Math.PI * 0.48, Math.PI * 0.48, false)
  ctx.quadraticCurveTo(r * 0.05, 0, Math.cos(-Math.PI * 0.48) * r, Math.sin(-Math.PI * 0.48) * r)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export function drawButterfly(ctx, x, y, size, flap, angle, c1, c2) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.shadowColor = c2
  ctx.shadowBlur = 12
  const span = 0.42 + 0.58 * Math.abs(Math.sin(flap))
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side * span, 1)
    ctx.fillStyle = c1
    ctx.beginPath()
    ctx.ellipse(size * 0.48, -size * 0.25, size * 0.58, size * 0.4, -0.35, 0, TAU)
    ctx.fill()
    ctx.fillStyle = c2
    ctx.beginPath()
    ctx.ellipse(size * 0.38, size * 0.28, size * 0.4, size * 0.28, 0.35, 0, TAU)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.52)'
    ctx.beginPath()
    ctx.arc(size * 0.52, -size * 0.24, size * 0.16, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.ellipse(0, 0, size * 0.09, size * 0.44, 0, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function drawSkull(ctx, x, y, r, c1, c2, outline = '#09090b') {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = c1
  ctx.strokeStyle = outline
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, -r * 0.12, r * 0.74, Math.PI * 0.12, Math.PI * 0.88, true)
  ctx.lineTo(-r * 0.44, r * 0.64)
  ctx.lineTo(r * 0.44, r * 0.64)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = c2
  ctx.lineWidth = 1.5
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath()
    ctx.moveTo(i * r * 0.17, r * 0.42)
    ctx.lineTo(i * r * 0.17, r * 0.64)
    ctx.stroke()
  }
  ctx.fillStyle = c2
  ctx.beginPath()
  ctx.ellipse(-r * 0.26, -r * 0.06, r * 0.2, r * 0.17, -0.15, 0, TAU)
  ctx.ellipse(r * 0.26, -r * 0.06, r * 0.2, r * 0.17, 0.15, 0, TAU)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(0, r * 0.08)
  ctx.lineTo(-r * 0.1, r * 0.28)
  ctx.lineTo(r * 0.1, r * 0.28)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export function drawPixelGrid(ctx, cx, cy, px, grid, palette) {
  ctx.save()
  ctx.imageSmoothingEnabled = false
  const rows = grid.length
  const cols = grid[0].length
  const ox = cx - (cols * px) / 2
  const oy = cy - (rows * px) / 2
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = grid[r][c]
      if (ch === '.' || !palette[ch]) continue
      ctx.fillStyle = palette[ch]
      ctx.fillRect(Math.round(ox + c * px), Math.round(oy + r * px), px, px)
    }
  }
  ctx.restore()
}

/** Mantém o centro do avatar transparente e limpo enquanto permite molduras de 24–40px na borda. */
export function clearInnerCenter(ctx, radius = 80) {
  ctx.save()
  const g = ctx.createRadialGradient(CX, CY, radius * 0.68, CX, CY, radius)
  g.addColorStop(0, 'rgba(0,0,0,1)')
  g.addColorStop(0.74, 'rgba(0,0,0,0.92)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(CX, CY, radius, 0, TAU)
  ctx.fill()
  ctx.restore()
}
