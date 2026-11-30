import {
  CX, CY, TAU, pt, hexToRgba, star4, taperedArc, drawFlower
} from './core.js'

function fillEllipse(ctx, x, y, rx, ry, rot, fill, stroke = '', lw = 2) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU)
  if (fill) { ctx.fillStyle = fill; ctx.fill() }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke() }
}

function fillCircle(ctx, x, y, r, fill, stroke = '', lw = 2) {
  fillEllipse(ctx, x, y, r, r, 0, fill, stroke, lw)
}

function drawBraidedArc(ctx, outerCol, dashCol, outerW, dashW, dashPat, a0, a1) {
  ctx.save()
  ctx.strokeStyle = outerCol; ctx.lineWidth = outerW; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(CX, CY, 97, a0, a1); ctx.stroke()
  ctx.strokeStyle = dashCol; ctx.lineWidth = dashW; ctx.setLineDash(dashPat)
  ctx.stroke()
  ctx.restore()
}

function drawTassel(ctx, x, y, rot, red, gold) {
  ctx.save()
  ctx.translate(x, y); ctx.rotate(rot)
  ctx.strokeStyle = red; ctx.lineWidth = 3.2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 12); ctx.stroke()
  fillCircle(ctx, 0, 13, 3.8, gold)
  ctx.strokeStyle = red; ctx.lineWidth = 2
  for (const dx of [-3, 0, 3]) { ctx.beginPath(); ctx.moveTo(dx * 0.4, 16); ctx.lineTo(dx, 28); ctx.stroke() }
  ctx.restore()
}

function drawHannyaMask(ctx, preset, phase) {
  const [crimson, gold, ivory] = preset.colors
  taperedArc(ctx, phase * 0.4, 2.2, 100, 14, hexToRgba(crimson, 0.72), crimson, 12)
  taperedArc(ctx, phase * 0.4 + Math.PI, 2.2, 100, 14, hexToRgba('#991b1b', 0.72), crimson, 10)
  drawBraidedArc(ctx, '#7f1d1d', gold, 7, 2.4, [7, 7], Math.PI * 0.18, Math.PI * 0.82)
  const sway = Math.sin(phase * 1.5) * 0.1
  drawTassel(ctx, 28, 152, sway + 0.15, crimson, gold)
  drawTassel(ctx, 212, 152, -sway - 0.15, crimson, gold)

  ctx.save()
  ctx.translate(CX, 38); ctx.scale(1.16, 1.16)
  for (const s of [-1, 1]) {
    const hg = ctx.createLinearGradient(s * 12, 0, s * 22, -32)
    hg.addColorStop(0, '#b45309'); hg.addColorStop(0.55, gold); hg.addColorStop(1, '#fef3c7')
    ctx.fillStyle = hg; ctx.strokeStyle = '#18181b'; ctx.lineWidth = 2.2
    ctx.beginPath(); ctx.moveTo(s * 9, -8); ctx.quadraticCurveTo(s * 24, -18, s * 19, -33)
    ctx.quadraticCurveTo(s * 12, -20, s * 17, -4); ctx.closePath(); ctx.fill(); ctx.stroke()
  }
  const fg = ctx.createRadialGradient(0, -4, 3, 0, 2, 26)
  fg.addColorStop(0, '#ef4444'); fg.addColorStop(0.65, crimson); fg.addColorStop(1, '#7f1d1d')
  ctx.fillStyle = fg; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 2.4
  ctx.beginPath(); ctx.moveTo(0, -15)
  ctx.bezierCurveTo(21, -15, 25, 0, 19, 10); ctx.quadraticCurveTo(13, 21, 0, 24)
  ctx.quadraticCurveTo(-13, 21, -19, 10); ctx.bezierCurveTo(-25, 0, -21, -15, 0, -15)
  ctx.fill(); ctx.stroke()

  for (const s of [-1, 1]) {
    fillEllipse(ctx, s * 8.5, -1, 5.2, 3.1, s * -0.28, '#fde047', '#09090b', 1.6)
    ctx.fillStyle = '#09090b'; ctx.fillRect(s * 8.5 - 0.9, -3.6, 1.8, 5.2)
    ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 2.4
    ctx.beginPath(); ctx.moveTo(s * 3, -5); ctx.quadraticCurveTo(s * 9, -10, s * 16, -6); ctx.stroke()
  }
  ctx.fillStyle = '#09090b'; ctx.beginPath(); ctx.roundRect(-11, 8, 22, 8.5, 4); ctx.fill()
  ctx.fillStyle = ivory
  for (const fx of [-8.5, -4, 4, 8.5]) {
    const h = Math.abs(fx) > 6 ? 4.8 : 2.8
    ctx.beginPath(); ctx.moveTo(fx - 2, 8); ctx.lineTo(fx, 8 + h); ctx.lineTo(fx + 2, 8); ctx.fill()
    ctx.beginPath(); ctx.moveTo(fx - 1.8, 16.5); ctx.lineTo(fx, 16.5 - h * 0.85); ctx.lineTo(fx + 1.8, 16.5); ctx.fill()
  }
  ctx.restore()
}

function drawManekiNeko(ctx, preset, phase) {
  const [white, crimson, gold] = preset.colors
  drawBraidedArc(ctx, crimson, gold, 9, 3.5, [10, 8], Math.PI * 0.16, Math.PI * 0.84)
  for (const [sx, off] of [[-99, 0], [99, 1.6]]) {
    const cy = 126 + Math.sin(phase * 2 + off) * 3
    fillEllipse(ctx, CX + sx, cy, 8.5, 11.5, 0, gold, '#92400e', 1.8)
    ctx.fillStyle = '#92400e'; ctx.fillRect(CX + sx - 3.5, cy - 1.2, 7, 2.4)
  }
  for (let i = 0; i < 6; i++) {
    const [fx, fy] = pt((i * TAU) / 6 + phase * 0.35, 106)
    star4(ctx, fx, fy, 6, phase + i, gold, 0.95)
  }

  ctx.save()
  ctx.translate(CX, 38); ctx.scale(1.22, 1.22)
  ctx.save()
  ctx.translate(-23, Math.sin(phase * 2) * 3.5); ctx.rotate(-0.22)
  ctx.fillStyle = white; ctx.strokeStyle = '#18181b'; ctx.lineWidth = 2.1
  ctx.beginPath(); ctx.roundRect(-6.5, -13, 13, 21, 6.5); ctx.fill(); ctx.stroke()
  for (const [px, py, pr] of [[0, -5, 3], [-2.8, -9.5, 1.3], [0, -10.5, 1.3], [2.8, -9.5, 1.3]]) fillCircle(ctx, px, py, pr, '#fb7185')
  ctx.restore()

  for (const s of [-1, 1]) {
    ctx.fillStyle = white; ctx.strokeStyle = '#18181b'; ctx.lineWidth = 2.2
    ctx.beginPath(); ctx.moveTo(s * 7, -11); ctx.lineTo(s * 17, -25); ctx.lineTo(s * 18, -5); ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#f472b6'
    ctx.beginPath(); ctx.moveTo(s * 10, -11); ctx.lineTo(s * 15, -20); ctx.lineTo(s * 16, -8); ctx.closePath(); ctx.fill()
  }
  fillEllipse(ctx, 0, 0, 19, 15.5, 0, white, '#18181b', 2.2)
  fillCircle(ctx, -9, -8, 5, '#f97316')
  fillCircle(ctx, 10, -7, 4, '#18181b')
  ctx.lineCap = 'round'
  for (const s of [-1, 1]) {
    ctx.strokeStyle = '#18181b'; ctx.lineWidth = 1.9
    ctx.beginPath(); ctx.arc(s * 7, -2, 3.2, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke()
    fillEllipse(ctx, s * 11, 2.5, 3, 1.8, 0, 'rgba(244, 114, 182, 0.55)')
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.1
    for (const wy of [0, 3]) { ctx.beginPath(); ctx.moveTo(s * 14, wy); ctx.lineTo(s * 21, wy - 1); ctx.stroke() }
  }
  fillCircle(ctx, 0, 1.5, 2, '#f43f5e')
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.arc(-2, 4, 2, 0, Math.PI); ctx.arc(2, 4, 2, 0, Math.PI); ctx.stroke()
  ctx.fillStyle = crimson; ctx.strokeStyle = '#18181b'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.roundRect(-14, 11.5, 28, 5, 2.5); ctx.fill(); ctx.stroke()
  fillCircle(ctx, 0, 16, 4.5, gold, '#18181b', 1.6)
  ctx.restore()
}

function drawDaruma(ctx, preset) {
  const [crimson, gold, ink] = preset.colors
  drawBraidedArc(ctx, crimson, gold, 10, 3.5, [8, 6], Math.PI * 0.14, Math.PI * 0.86)
  for (const s of [-1, 1]) drawFlower(ctx, CX + s * 98, 126, 12, 5, '#fbcfe8', gold, s * 0.4)

  ctx.save()
  ctx.translate(CX, 36); ctx.scale(1.26, 1.26)
  fillEllipse(ctx, 0, 1, 19, 17, 0, crimson, '#18181b', 2.4)
  ctx.strokeStyle = gold; ctx.lineWidth = 3.5
  ctx.beginPath(); ctx.arc(0, 4, 14, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke()
  fillEllipse(ctx, 0, -1, 12.5, 8.5, 0, '#fef3c7')
  ctx.strokeStyle = ink; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 2, -6); ctx.quadraticCurveTo(s * 7, -9, s * 10.5, -4.5); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(s * 2, 4); ctx.lineTo(s * 9, 6.5); ctx.stroke()
  }
  for (const sx of [-5, 5]) fillCircle(ctx, sx, -1, 3.2, '#ffffff', ink, 1.6)
  fillCircle(ctx, -5, -1, 1.9, ink)
  ctx.restore()
}

function drawRamenBowl(ctx, preset, phase) {
  const [lacquer, noodle, narutoPink] = preset.colors
  drawBraidedArc(ctx, '#18181b', lacquer, 15, 11, [], 0, TAU)
  drawBraidedArc(ctx, lacquer, noodle, 11, 2.6, [10, 6], Math.PI * 0.2, Math.PI * 0.8)
  ctx.strokeStyle = noodle; ctx.lineWidth = 3.2; ctx.lineCap = 'round'
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.arc(CX, CY, 91, s === -1 ? Math.PI * 1.05 : Math.PI * 1.72, s === -1 ? Math.PI * 1.28 : Math.PI * 1.95); ctx.stroke()
  }
  ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5.5
  ctx.beginPath(); ctx.moveTo(50, 18); ctx.lineTo(190, 36); ctx.moveTo(50, 35); ctx.lineTo(190, 17); ctx.stroke()
  for (let i = -1; i <= 1; i++) {
    const sy = 44 - ((phase * 8 + (i + 1) * 5) % 14)
    ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = 2.2
    ctx.beginPath(); ctx.arc(CX + i * 24, sy, 4, 0, Math.PI); ctx.stroke()
  }
  ctx.save(); ctx.translate(22, 130 + Math.sin(phase) * 2.5)
  fillEllipse(ctx, 0, 0, 12, 15, -0.2, '#ffffff', '#18181b', 2.2)
  fillCircle(ctx, 0, 2, 7.2, '#f97316')
  ctx.restore()
  ctx.save(); ctx.translate(218, 130 - Math.sin(phase) * 2.5)
  fillCircle(ctx, 0, 0, 14, '#ffffff', '#18181b', 2.2)
  ctx.strokeStyle = narutoPink; ctx.lineWidth = 2.8
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 1.55); ctx.stroke()
  ctx.restore()
}

function drawOnigiri(ctx, preset) {
  const [rice, nori, blush] = preset.colors
  drawBraidedArc(ctx, hexToRgba('#4ade80', 0.45), '#86efac', 14, 8.5, [], 0, TAU)
  for (let i = 0; i < 4; i++) {
    const [ox, oy] = pt((i * TAU) / 4 + Math.PI / 4, 102)
    ctx.save(); ctx.translate(ox, oy); ctx.scale(1.32, 1.32)
    ctx.fillStyle = rice; ctx.strokeStyle = '#334155'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.quadraticCurveTo(16, 10, 13, 12.5)
    ctx.quadraticCurveTo(0, 15, -13, 12.5); ctx.quadraticCurveTo(-16, 10, 0, -13)
    ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.fillStyle = nori; ctx.beginPath(); ctx.roundRect(-6.5, 4.5, 13, 8, 2); ctx.fill()
    for (const sx of [-4.2, 4.2]) fillCircle(ctx, sx, -2.5, 1.3, '#09090b')
    for (const sx of [-6.5, 6.5]) fillCircle(ctx, sx, -0.5, 1.6, blush)
    ctx.restore()
  }
}

export function drawJapanIcons(ctx, preset, phase) {
  switch (preset.motif) {
    case 'mascara_oni': return drawHannyaMask(ctx, preset, phase)
    case 'maneki_neko': return drawManekiNeko(ctx, preset, phase)
    case 'daruma_sorte': return drawDaruma(ctx, preset)
    case 'ramen_tigela': return drawRamenBowl(ctx, preset, phase)
    default: return drawOnigiri(ctx, preset)
  }
}
