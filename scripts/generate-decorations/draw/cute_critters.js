import {
  CX, CY, TAU, pt, hexToRgba, drawHeart, star5
} from './core.js'
import {
  drawSoftRing, drawSatinBow, drawCuteFlower, drawStrawberry, drawSparkleOrbit
} from './sweet_helpers.js'

function drawMiniBee(ctx, x, y, angle, flap, scale = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(scale, scale)

  // Asinhas translúcidas batendo rapidamente
  const wingSpread = 0.35 + Math.sin(flap) * 0.28
  for (const [oy, rot] of [[-5, -wingSpread], [-4, -wingSpread - 0.35]]) {
    ctx.fillStyle = 'rgba(224, 242, 254, 0.88)'
    ctx.strokeStyle = '#38bdf8'
    ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.ellipse(-1, oy - 3, 5.5, 8.5, rot, 0, TAU); ctx.fill(); ctx.stroke()
  }

  // Corpinho amarelinho listrado com ferrãozinho e rosto fofo
  ctx.fillStyle = '#18181b'
  ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-14, -2); ctx.lineTo(-10, 2); ctx.closePath(); ctx.fill()

  ctx.fillStyle = '#facc15'
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = 1.7
  ctx.beginPath(); ctx.ellipse(0, 0, 10.5, 7.6, 0, 0, TAU); ctx.fill(); ctx.stroke()

  ctx.save()
  ctx.beginPath(); ctx.ellipse(0, 0, 9.6, 6.8, 0, 0, TAU); ctx.clip()
  ctx.fillStyle = '#18181b'
  ctx.fillRect(-5.5, -8, 2.8, 16)
  ctx.fillRect(-0.5, -8, 2.8, 16)
  ctx.restore()

  // Olhinho, bochecha rosa e mini anteninhas na frente
  ctx.fillStyle = '#18181b'
  ctx.beginPath(); ctx.arc(6.2, -1.6, 1.5, 0, TAU); ctx.fill()
  ctx.fillStyle = '#f472b6'
  ctx.beginPath(); ctx.ellipse(5.5, 2.1, 2.1, 1.2, 0, 0, TAU); ctx.fill()

  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 1.4; ctx.lineCap = 'round'
  for (const dy of [-2.5, 0.5]) {
    ctx.beginPath(); ctx.moveTo(9, dy - 3); ctx.quadraticCurveTo(13, dy - 7, 15, dy - 6); ctx.stroke()
    ctx.fillStyle = '#fde047'
    ctx.beginPath(); ctx.arc(15, dy - 6, 1.7, 0, TAU); ctx.fill()
  }
  ctx.restore()
}

function drawCuteBee(ctx, preset, phase) {
  const [gold, black, paleYellow] = preset.colors
  drawSoftRing(ctx, { outerCol: gold, midCol: '#eab308', innerCol: paleYellow, strokeCol: black, radius: 95, width: 12, glowCol: gold, glowBlur: 12 })

  // Listras suaves de abelha ao redor do anel
  ctx.save()
  ctx.strokeStyle = black
  ctx.lineWidth = 4.2
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + 0.25
    ctx.beginPath()
    ctx.arc(CX, CY, 95, a, a + 0.12)
    ctx.stroke()
  }
  ctx.restore()

  // Rastro pontilhado leve de voo + 3 abelhinhas voando ao redor da borda
  ctx.save()
  ctx.strokeStyle = hexToRgba('#fef08a', 0.65)
  ctx.lineWidth = 1.6
  ctx.setLineDash([2.5, 5.5])
  ctx.beginPath(); ctx.arc(CX, CY, 110, 0, TAU); ctx.stroke()
  ctx.restore()

  // Anteninhas curvas no topo
  ctx.save()
  ctx.strokeStyle = black
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  for (const side of [-1, 1]) {
    const sway = Math.sin(phase * 2 + side) * 2
    ctx.beginPath()
    ctx.moveTo(CX + side * 12, 26)
    ctx.quadraticCurveTo(CX + side * 22, 12, CX + side * 26 + sway, 14)
    ctx.stroke()
    ctx.fillStyle = gold
    ctx.strokeStyle = black
    ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.arc(CX + side * 26 + sway, 14, 4.2, 0, TAU); ctx.fill(); ctx.stroke()
  }
  ctx.restore()

  for (let i = 0; i < 3; i++) {
    const orbitAng = (i * TAU) / 3 + phase * 0.5 + 0.25
    const r = 110 + Math.sin(phase * 2 + i * 2) * 3.5
    const [bx, by] = pt(orbitAng, r)
    drawMiniBee(ctx, bx, by, orbitAng + Math.PI * 0.5, phase * 4 + i * 2, 0.92)
  }

  // Gota de mel dourada na base + margaridas
  ctx.save()
  ctx.translate(CX, 214)
  ctx.fillStyle = '#f59e0b'
  ctx.strokeStyle = '#78350f'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-14, -4)
  ctx.quadraticCurveTo(-8, 6, -4, -3)
  ctx.quadraticCurveTo(0, 12, 4, -3)
  ctx.quadraticCurveTo(8, 5, 14, -4)
  ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.restore()

  drawCuteFlower(ctx, CX - 56, 200, 7.8, '#ffffff', gold, phase * 0.3)
  drawCuteFlower(ctx, CX + 56, 200, 7.8, '#ffffff', gold, -phase * 0.3)
}

function drawLadybugIcon(ctx, x, y, rot, red, black) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = black
  ctx.beginPath(); ctx.arc(0, -6.5, 5, 0, TAU); ctx.fill()
  ctx.strokeStyle = black; ctx.lineWidth = 1.5
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 2, -10); ctx.lineTo(side * 5, -14); ctx.stroke()
  }
  ctx.fillStyle = red
  ctx.beginPath(); ctx.ellipse(0, 1, 9.5, 10.5, 0, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 11); ctx.stroke()
  ctx.fillStyle = black
  for (const [sx, sy, sr] of [[-4, -2, 1.8], [4, -1, 1.8], [-3.5, 5, 1.6], [3.5, 5, 1.6]]) {
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill()
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.beginPath(); ctx.arc(-4.5, -5, 1.6, 0, TAU); ctx.fill()
  ctx.restore()
}

function drawCuteLadybug(ctx, preset, phase) {
  const [red, black, green] = preset.colors
  drawSoftRing(ctx, { outerCol: green, midCol: '#16a34a', innerCol: '#bbf7d0', strokeCol: '#14532d', radius: 95, width: 11.5, glowCol: green, glowBlur: 11 })

  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + 0.2
    const [lx, ly] = pt(a, 102)
    ctx.save()
    ctx.translate(lx, ly)
    ctx.rotate(a + 0.6)
    ctx.fillStyle = i % 2 === 0 ? '#22c55e' : '#15803d'
    ctx.strokeStyle = '#052e16'
    ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.2, 0, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.restore()
  }

  drawLadybugIcon(ctx, CX + 56, 40 + Math.sin(phase) * 2, 0.6 + Math.sin(phase) * 0.08, red, black)
  drawLadybugIcon(ctx, CX - 56, 200 - Math.sin(phase) * 2, -2.4 - Math.sin(phase) * 0.08, red, black)
  drawCuteFlower(ctx, CX, 24, 9.2, '#ffffff', '#facc15', phase * 0.35, '#14532d')
  drawCuteFlower(ctx, CX + 44, 204, 7.6, '#ffffff', '#facc15', -phase * 0.35, '#14532d')
  drawSparkleOrbit(ctx, 5, 109, phase, '#bbf7d0', 5)
}

function drawHoneyBear(ctx, preset, phase) {
  const [caramel, cream, honey] = preset.colors
  drawSoftRing(ctx, { outerCol: caramel, midCol: '#b45309', innerCol: cream, strokeCol: '#451a03', radius: 96, width: 12, glowCol: honey, glowBlur: 11 })

  // Orelhinhas redondas de ursinho caramelo
  for (const side of [-1, 1]) {
    const bob = Math.sin(phase + side) * 1.4
    ctx.save()
    ctx.translate(CX + side * 56, 36 + bob)
    ctx.fillStyle = caramel
    ctx.strokeStyle = '#451a03'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(0, 0, 18.5, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.fillStyle = cream
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill()
    ctx.restore()
  }

  // Mel dourado escorrendo em gotas na base + lacinho doce
  ctx.save()
  ctx.translate(CX, 214)
  ctx.fillStyle = '#fbbf24'
  ctx.strokeStyle = '#78350f'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-24, -4)
  ctx.quadraticCurveTo(-18, 11, -13, 4)
  ctx.quadraticCurveTo(-7, 13, -3, 2)
  ctx.quadraticCurveTo(0, 17, 4, 3)
  ctx.quadraticCurveTo(10, 12, 14, 4)
  ctx.quadraticCurveTo(19, 10, 24, -4)
  ctx.quadraticCurveTo(0, -1, -24, -4)
  ctx.closePath()
  ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#fef08a'
  ctx.beginPath(); ctx.arc(0.5, 9, 1.8, 0, TAU); ctx.fill()
  ctx.beginPath(); ctx.arc(-15, 4.5, 1.4, 0, TAU); ctx.fill()
  ctx.restore()

  drawSatinBow(ctx, CX, 24, 0.88, 0, honey, cream, '#92400e', phase)
  drawSparkleOrbit(ctx, 5, 109, phase, cream, 5.2)
}

function drawBowBunny(ctx, preset, phase) {
  const [white, pink, lavender] = preset.colors
  drawSoftRing(ctx, { outerCol: white, midCol: '#fce7f3', innerCol: lavender, strokeCol: '#9d174d', radius: 95, width: 11.5, glowCol: pink, glowBlur: 12 })

  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 40, 29)
    ctx.rotate(side * 0.24 + Math.sin(phase + side) * 0.06)
    ctx.fillStyle = white
    ctx.strokeStyle = '#831843'
    ctx.lineWidth = 1.9
    ctx.beginPath(); ctx.ellipse(0, -7, 11.5, 19.5, 0, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.fillStyle = pink
    ctx.beginPath(); ctx.ellipse(0, -6.5, 5.8, 12.5, 0, 0, TAU); ctx.fill()
    ctx.restore()
  }

  drawSatinBow(ctx, CX + 34, 31, 0.92, 0.26, lavender, '#ede9fe', '#7c3aed', phase, true)
  // Rabinho pompom fofo na base
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#9d174d'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.arc(CX, 214, 10.5, 0, TAU); ctx.fill(); ctx.stroke()
  drawCuteFlower(ctx, CX - 56, 200, 7.6, lavender, '#fef08a', phase * 0.4)
  drawSparkleOrbit(ctx, 5, 109, -phase, pink, 5.2)
}

function drawBerryKitty(ctx, preset, phase) {
  const [pastelPink, red, leafGreen] = preset.colors
  drawSoftRing(ctx, { outerCol: pastelPink, midCol: '#f9a8d4', innerCol: '#fff1f2', strokeCol: '#9f1239', radius: 95, width: 11.5, glowCol: red, glowBlur: 11 })

  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 56, 36)
    ctx.rotate(side * 0.42 + Math.sin(phase + side) * 0.04)
    ctx.fillStyle = pastelPink
    ctx.strokeStyle = '#881337'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-17, 13); ctx.quadraticCurveTo(-6, -21, 2, -23); ctx.quadraticCurveTo(14, -14, 17, 14); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#fb7185'
    ctx.beginPath()
    ctx.moveTo(-9, 8); ctx.quadraticCurveTo(-2, -11, 2, -13); ctx.quadraticCurveTo(8, -7, 9, 8); ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  drawStrawberry(ctx, CX, 214, 1.05, Math.sin(phase) * 0.06)
  drawStrawberry(ctx, CX - 76, 178, 0.72, -0.35)
  drawStrawberry(ctx, CX + 76, 178, 0.72, 0.35)
  drawCuteFlower(ctx, CX, 24, 8, '#ffffff', leafGreen, phase * 0.3)
  drawSparkleOrbit(ctx, 5, 109, phase, '#fda4af', 5)
}

function drawCloudSheep(ctx, preset, phase) {
  const [wool, pink, sky] = preset.colors
  drawSoftRing(ctx, { outerCol: wool, midCol: '#f1f5f9', innerCol: sky, strokeCol: '#64748b', radius: 95, width: 9.5, glowCol: sky, glowBlur: 12 })

  // Lã fofinha em nuvens contínuas ao redor do círculo (contorno externo unificado + enchimento macio)
  const puffs = 24
  const coords = []
  for (let i = 0; i < puffs; i++) {
    const a = (i * TAU) / puffs
    coords.push(pt(a, 96 + Math.sin(phase * 2 + i) * 1.4))
  }
  ctx.fillStyle = '#64748b'
  for (const [wx, wy] of coords) {
    ctx.beginPath(); ctx.arc(wx, wy, 11.4, 0, TAU); ctx.fill()
  }
  ctx.fillStyle = '#e2e8f0'
  for (const [wx, wy] of coords) {
    ctx.beginPath(); ctx.arc(wx, wy + 1.2, 9.6, 0, TAU); ctx.fill()
  }
  ctx.fillStyle = wool
  for (const [wx, wy] of coords) {
    ctx.beginPath(); ctx.arc(wx, wy - 0.6, 9.2, 0, TAU); ctx.fill()
  }

  // Orelhas caídas rosadas nas laterais superiores + lacinho azul no topo
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 80, 56)
    ctx.rotate(side * (0.55 + Math.sin(phase) * 0.05))
    ctx.fillStyle = pink
    ctx.strokeStyle = '#9d174d'
    ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.ellipse(side * 5, 11, 9.5, 18, 0, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.restore()
  }

  drawSatinBow(ctx, CX, 22, 0.9, 0, sky, '#e0f2fe', '#0284c7', phase)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + phase * 0.4
    const [sx, sy] = pt(a, 110)
    star5(ctx, sx, sy, 5.8, phase + i, i % 2 === 0 ? '#fde047' : '#ffffff')
  }
}

export function drawCuteCritter(ctx, preset, phase) {
  switch (preset.motif) {
    case 'cute_bee': return drawCuteBee(ctx, preset, phase)
    case 'cute_ladybug': return drawCuteLadybug(ctx, preset, phase)
    case 'cute_honey_bear': return drawHoneyBear(ctx, preset, phase)
    case 'cute_bow_bunny': return drawBowBunny(ctx, preset, phase)
    case 'cute_berry_kitty': return drawBerryKitty(ctx, preset, phase)
    case 'cute_cloud_sheep': return drawCloudSheep(ctx, preset, phase)
  }
}
