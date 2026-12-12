import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, star4
} from './core.js'

export function drawPokeRing(ctx, { outerCol, midCol, innerCol, strokeCol = '#18181b', radius = 95, width = 12, glowCol, glowBlur = 13 }) {
  ctx.save()
  if (glowCol) {
    ctx.shadowColor = glowCol
    ctx.shadowBlur = glowBlur
  }
  ctx.strokeStyle = strokeCol
  ctx.lineWidth = width + 3.4
  ctx.beginPath(); ctx.arc(CX, CY, radius, 0, TAU); ctx.stroke()
  ctx.shadowBlur = 0

  const g = ctx.createLinearGradient(CX - radius, CY - radius, CX + radius, CY + radius)
  g.addColorStop(0, outerCol)
  g.addColorStop(0.5, midCol)
  g.addColorStop(1, outerCol)
  ctx.strokeStyle = g
  ctx.lineWidth = width
  ctx.beginPath(); ctx.arc(CX, CY, radius, 0, TAU); ctx.stroke()

  if (innerCol) {
    ctx.strokeStyle = hexToRgba(innerCol, 0.72)
    ctx.lineWidth = 2.4
    ctx.beginPath(); ctx.arc(CX, CY, radius - width * 0.24, 0, TAU); ctx.stroke()
  }
  ctx.restore()
}

export function drawBulbasaur(ctx, preset, phase) {
  const [, , leafGreen] = preset.colors
  drawPokeRing(ctx, { outerCol: '#5ec2a6', midCol: '#3fa389', innerCol: '#a7f3d0', strokeCol: '#134e4a', glowCol: leafGreen, glowBlur: 13 })
  taperedArc(ctx, phase, Math.PI * 0.65, 102, 5.5, hexToRgba('#86efac', 0.68), '#22c55e', 10)

  // Manchas verde-petróleo características bem visíveis ao redor do anel
  for (const [ang, rx, ry, rot] of [
    [-2.58, 7.5, 4.4, 0.3], [-2.95, 6.0, 3.6, -0.4],
    [-0.56, 7.5, 4.4, -0.3], [-0.18, 6.2, 3.8, 0.4],
    [0.52, 7.2, 4.2, 0.6], [1.57, 8.2, 4.5, 0], [2.58, 7.2, 4.2, -0.6]
  ]) {
    const [mx, my] = pt(ang, 95)
    ctx.save(); ctx.translate(mx, my); ctx.rotate(ang + rot)
    ctx.fillStyle = '#1d6b5e'; ctx.strokeStyle = '#0f3d35'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.restore()
  }

  // Orelhas turquesa arredondadas projetadas para fora ao lado do bulbo
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 52, 36)
    ctx.rotate(side * 0.56)
    ctx.fillStyle = '#5ec2a6'; ctx.strokeStyle = '#134e4a'; ctx.lineWidth = 2.0; ctx.lineJoin = 'round'
    ctx.beginPath(); ctx.moveTo(-10, 4); ctx.quadraticCurveTo(0, -21, 10, 4); ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#1d6b5e'
    ctx.beginPath(); ctx.moveTo(-5, 2); ctx.quadraticCurveTo(0, -11, 5, 2); ctx.closePath(); ctx.fill()
    ctx.restore()
  }

  // Bulbo vegetal em gomos limpo e bem definido no topo
  ctx.save()
  ctx.translate(CX, 27 + Math.sin(phase) * 1.0)
  ctx.fillStyle = '#1e7e3c'; ctx.strokeStyle = '#052e16'; ctx.lineWidth = 1.9; ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(-29, 7); ctx.bezierCurveTo(-31, -11, -12, -18, 0, -24)
  ctx.bezierCurveTo(12, -18, 31, -11, 29, 7); ctx.quadraticCurveTo(0, 12, -29, 7)
  ctx.closePath(); ctx.fill(); ctx.stroke()

  ctx.fillStyle = '#28a745'
  ctx.beginPath()
  ctx.moveTo(-17, 7); ctx.bezierCurveTo(-19, -7, -6, -17, 0, -24)
  ctx.bezierCurveTo(6, -17, 19, -7, 17, 7); ctx.quadraticCurveTo(0, 10, -17, 7)
  ctx.closePath(); ctx.fill(); ctx.stroke()

  ctx.fillStyle = '#4ade80'
  ctx.beginPath()
  ctx.moveTo(-7, 6.5); ctx.quadraticCurveTo(-2, -14, 0, -23); ctx.quadraticCurveTo(5, -11, 7, 6.5); ctx.closePath()
  ctx.fill(); ctx.stroke()
  ctx.restore()

  // Duas vinhas curtas e elegantes brotando na base lateral sem cobrir as manchas
  for (const side of [-1, 1]) {
    const sway = Math.sin(phase * 2 + side) * 3.5
    ctx.save()
    ctx.strokeStyle = '#052e16'; ctx.lineWidth = 5.6; ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(CX + side * 62, 191)
    ctx.quadraticCurveTo(CX + side * 90, 196, CX + side * 100, 170 + sway)
    ctx.stroke()
    ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 3.0; ctx.stroke()
    ctx.fillStyle = '#4ade80'; ctx.strokeStyle = '#052e16'; ctx.lineWidth = 1.2
    ctx.translate(CX + side * 100, 170 + sway); ctx.rotate(side * -0.55)
    ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 4, 0, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.restore()
  }

  // 4 Folhas Navalha (Razor Leaf) nítidas orbitando ao redor
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4 + phase * 0.48 + 0.45
    const [lx, ly] = pt(a, 109)
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(a + 0.85)
    ctx.fillStyle = i % 2 === 0 ? '#4ade80' : '#86efac'; ctx.strokeStyle = '#052e16'; ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(-10.5, 0); ctx.quadraticCurveTo(0, -6.5, 10.5, 0); ctx.quadraticCurveTo(0, 6.5, -10.5, 0)
    ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(-6.5, 0); ctx.lineTo(6.5, 0); ctx.stroke()
    ctx.restore()
  }
}

export function drawGengar(ctx, _preset, phase) {
  // Mãos roxas 3D com 3 garras nos cantos (atrás do anel para fundir sem costura)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 90, 95)
    ctx.scale(side, 1)
    ctx.rotate(-0.66 + Math.sin(phase + side) * 0.05)
    const hg = ctx.createLinearGradient(0, -15, 0, 15)
    hg.addColorStop(0, '#9a82c9'); hg.addColorStop(0.55, '#755da8'); hg.addColorStop(1, '#563f87')
    ctx.fillStyle = hg; ctx.strokeStyle = '#1c1033'; ctx.lineWidth = 2.1; ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(-4, -13)
    ctx.quadraticCurveTo(10, -14, 21, -7)
    ctx.lineTo(29, -9); ctx.lineTo(25, -3)
    ctx.lineTo(33, 0); ctx.lineTo(25, 3)
    ctx.lineTo(28, 9); ctx.lineTo(20, 8)
    ctx.quadraticCurveTo(10, 14, -4, 13)
    ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.restore()
  }

  // Pernas curtas roxas 3D com 3 garras nos cantos inferiores (atrás do anel)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 56, 196)
    ctx.scale(side, 1)
    ctx.rotate(-0.45 + Math.sin(phase - side) * 0.04)
    const lg = ctx.createLinearGradient(0, -4, 0, 29)
    lg.addColorStop(0, '#8b72be'); lg.addColorStop(0.55, '#685199'); lg.addColorStop(1, '#493475')
    ctx.fillStyle = lg; ctx.strokeStyle = '#1c1033'; ctx.lineWidth = 2.1; ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(-13, -4)
    ctx.quadraticCurveTo(-14, 11, -11, 21)
    ctx.lineTo(-10, 26); ctx.lineTo(-4, 22)
    ctx.lineTo(0, 29); ctx.lineTo(4, 22)
    ctx.lineTo(10, 25); ctx.lineTo(11, 19)
    ctx.quadraticCurveTo(14, 10, 13, -4)
    ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.restore()
  }

  drawPokeRing(ctx, {
    outerCol: '#8b72be',
    midCol: '#5e4691',
    innerCol: '#392661',
    strokeCol: '#1c1033',
    width: 14,
    glowCol: '#9333ea',
    glowBlur: 16
  })
  taperedArc(ctx, phase, Math.PI * 0.72, 105, 5.5, hexToRgba('#c084fc', 0.65), '#7e22ce', 10)
  taperedArc(ctx, phase + Math.PI, Math.PI * 0.6, 105, 4.5, hexToRgba('#a855f7', 0.55), '#7e22ce', 10)

  // Orelhas/chifres longos e 5 espinhos assimétricos centralizados no topo
  const earWave = Math.sin(phase) * 1.4
  const tg = ctx.createLinearGradient(CX, 5, CX, 48)
  tg.addColorStop(0, '#a48cd4'); tg.addColorStop(0.55, '#7a61ad'); tg.addColorStop(1, '#563e87')
  ctx.fillStyle = tg; ctx.strokeStyle = '#1c1033'; ctx.lineWidth = 2.1; ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(CX - 58, 45)
  ctx.lineTo(CX - 65 + earWave, 5)
  ctx.lineTo(CX - 28, 25)
  ctx.lineTo(CX - 21, 15); ctx.lineTo(CX - 15, 22)
  ctx.lineTo(CX - 8, 10); ctx.lineTo(CX - 2, 20)
  ctx.lineTo(CX + 3, 9); ctx.lineTo(CX + 9, 20)
  ctx.lineTo(CX + 15, 11); ctx.lineTo(CX + 21, 21)
  ctx.lineTo(CX + 26, 16); ctx.lineTo(CX + 28, 25)
  ctx.lineTo(CX + 65 - earWave, 5)
  ctx.lineTo(CX + 58, 45)
  ctx.arc(CX, CY, 95, -Math.atan2(75, 58), -Math.PI + Math.atan2(75, 58), true)
  ctx.closePath(); ctx.fill(); ctx.stroke()

  // Aura fantasma limpa nos flancos sem encostar nas mãos nem nas pernas
  const ballAngles = [0.42, 2.72]
  const glintAngles = [0.15, 2.99]
  for (let i = 0; i < 2; i++) {
    const a = ballAngles[i] + phase * 0.55
    const [bx, by] = pt(a, 110)
    glowOrb(ctx, bx, by, 9.5, '#f0abfc', '#9333ea', 0.9)
    ctx.fillStyle = '#1e1b4b'; ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, TAU); ctx.fill(); ctx.stroke()

    const [gx, gy] = pt(glintAngles[i] + phase * 0.55, 109)
    glowOrb(ctx, gx, gy, 4.5, '#ffffff', '#c084fc', 0.85)
  }
}

export function drawEevee(ctx, preset, phase) {
  const [caramel, cream, darkBrown] = preset.colors
  drawPokeRing(ctx, { outerCol: caramel, midCol: '#d97706', innerCol: cream, strokeCol: darkBrown, glowCol: '#fbbf24', glowBlur: 13 })

  // Grandes orelhas de raposa com tufos na base e interior marrom-chocolate
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 48, 40)
    ctx.rotate(side * 0.44 + Math.sin(phase + side) * 0.04)
    ctx.fillStyle = caramel; ctx.strokeStyle = darkBrown; ctx.lineWidth = 2.1
    ctx.beginPath()
    ctx.moveTo(-14, 11); ctx.bezierCurveTo(-16, -15, -5, -31, 0, -35)
    ctx.bezierCurveTo(7, -28, 16, -13, 14, 11); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#451a03'
    ctx.beginPath()
    ctx.moveTo(-8, 7); ctx.quadraticCurveTo(0, -20, 0, -25); ctx.quadraticCurveTo(6, -16, 8, 7); ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  // Juba felpuda creme em camadas abraçando a base do anel
  ctx.save()
  ctx.translate(CX, 212)
  ctx.fillStyle = '#fde68a'; ctx.strokeStyle = darkBrown; ctx.lineWidth = 1.6
  for (const [tx, ty, r] of [[-24, -4, 8], [-13, 1, 9.5], [0, 3, 11], [13, 1, 9.5], [24, -4, 8]]) {
    ctx.beginPath(); ctx.arc(tx, ty, r, 0, TAU); ctx.fill(); ctx.stroke()
  }
  ctx.fillStyle = cream
  for (const [tx, ty, r] of [[-17, -1, 6.5], [-6, 3, 7.8], [6, 3, 7.8], [17, -1, 6.5]]) {
    ctx.beginPath(); ctx.arc(tx, ty, r, 0, TAU); ctx.fill()
  }
  ctx.restore()

  // Cauda felpuda grande caramelada com ponta creme em zigue-zague na lateral direita
  ctx.save()
  ctx.translate(CX + 82, 168)
  ctx.rotate(-0.55 + Math.sin(phase * 2) * 0.08)
  ctx.fillStyle = caramel; ctx.strokeStyle = darkBrown; ctx.lineWidth = 1.9
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 11, 0, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.fillStyle = cream
  ctx.beginPath()
  ctx.moveTo(6, -8.5); ctx.lineTo(20, -3); ctx.lineTo(15, 1.5); ctx.lineTo(21, 6.5); ctx.lineTo(5, 8.5)
  ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.restore()

  const eeveeCols = ['#ef4444', '#38bdf8', '#facc15', '#a855f7', '#f472b6', '#4ade80']
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + phase * 0.45
    const [sx, sy] = pt(a, 109)
    star4(ctx, sx, sy, 5.6, phase + i, eeveeCols[i], 0.92)
  }
}
