import { CX, CY, TAU, pt, hexToRgba, drawRing, fluffyCloud, drawHeart, star4 } from './core.js'
import {
  drawSoftRing, drawSatinBow, drawCuteFlower, drawSparkleOrbit
} from './sweet_helpers.js'

function drawHelloKitty(ctx, preset, phase) {
  const [white, red, pink] = preset.colors
  drawSoftRing(ctx, { outerCol: white, midCol: '#fce7f3', innerCol: pink, strokeCol: '#334155', radius: 96, width: 11.5, glowCol: pink, glowBlur: 14 })

  // Orelhas brancas clássicas no topo
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 56, 36)
    ctx.rotate(side * 0.44 + Math.sin(phase + side) * 0.03)
    ctx.fillStyle = white
    ctx.strokeStyle = '#18181b'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(-19, 14)
    ctx.quadraticCurveTo(-8, -22, 2, -24)
    ctx.quadraticCurveTo(15, -16, 18, 15)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  // Laço vermelho icônico preso na orelha direita
  drawSatinBow(ctx, CX + 58, 34, 1.02, 0.28 + Math.sin(phase) * 0.05, red, '#fca5a5', '#991b1b', phase)

  // Bigodinhos laterais sutis na borda externa
  ctx.save()
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = 2.1
  ctx.lineCap = 'round'
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath()
      ctx.moveTo(CX + side * 100, CY + 6 + i * 7)
      ctx.lineTo(CX + side * 116, CY + 4 + i * 10)
      ctx.stroke()
    }
  }
  ctx.restore()

  // Maçãzinha brilhante na base + florzinhas delicadas
  ctx.save()
  ctx.translate(CX - 34, 210)
  ctx.fillStyle = red
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(0, 2, 8.5, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#22c55e'
  ctx.beginPath()
  ctx.ellipse(4, -7, 4.5, 2.4, -0.5, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.beginPath()
  ctx.arc(-3, -1, 2, 0, TAU)
  ctx.fill()
  ctx.restore()

  drawCuteFlower(ctx, CX + 36, 210, 9.5, '#ffffff', '#facc15', phase * 0.5)
  drawSparkleOrbit(ctx, 6, 108, phase, pink, 5.5)
}

function drawKuromiEar(ctx, x, y, rot, hoodCol) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = hoodCol
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2.4
  ctx.lineJoin = 'round'
  // Formato angular em losango de bobo fiel à Kuromi original + bolinha preta na ponta
  ctx.beginPath()
  ctx.moveTo(-12, 8)
  ctx.lineTo(-22, -7)
  ctx.lineTo(0, -33)
  ctx.lineTo(20, -9)
  ctx.lineTo(11, 8)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = hoodCol
  ctx.beginPath()
  ctx.arc(0, -35, 6.2, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawKuromi(ctx, preset, phase) {
  const [, pink, purple] = preset.colors
  const hoodCol = '#2d2d32'
  const skullPink = '#f48fb1'

  drawSoftRing(ctx, { outerCol: '#3f3f46', midCol: hoodCol, innerCol: '#d8b4fe', strokeCol: '#09090b', radius: 96, width: 12.5, glowCol: purple, glowBlur: 18 })

  // Touca grafite no topo com contorno preto nítido
  ctx.save()
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 17
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(CX, CY, 96, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke()
  ctx.strokeStyle = hoodCol
  ctx.lineWidth = 12.5
  ctx.stroke()
  ctx.restore()

  // Orelhas angulares assimétricas com bolinhas escuras nas pontas (idênticas à referência)
  const sway = Math.sin(phase * 2) * 0.03
  drawKuromiEar(ctx, CX - 54, 42, -0.38 + sway, hoodCol)
  drawKuromiEar(ctx, CX + 58, 48, 0.78 - sway, hoodCol)

  // Caveirinha rosa da Kuromi fiel: olho esquerdo cheio + olho direito piscando + 3 dentinhos
  ctx.save()
  ctx.translate(CX, 23 + Math.sin(phase) * 1.2)
  ctx.fillStyle = skullPink
  ctx.beginPath()
  ctx.ellipse(0, -1, 13, 9.8, 0, 0, TAU)
  ctx.fill()
  ctx.fillRect(-7.5, 5, 15, 6.2)
  ctx.fillStyle = hoodCol
  ctx.fillRect(-3.6, 8.2, 1.8, 3.2)
  ctx.fillRect(1.8, 8.2, 1.8, 3.2)

  ctx.fillStyle = '#09090b'
  ctx.beginPath(); ctx.ellipse(-4.6, 0, 2.1, 2.7, 0, 0, TAU); ctx.fill()
  ctx.strokeStyle = '#09090b'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(4.8, 1.2, 2.8, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke()
  ctx.restore()

  // Gola de bobo da corte na base com 3 pontas e bolinhas rosa + rabinho de seta à direita
  ctx.save()
  ctx.translate(CX, 212)
  ctx.fillStyle = hoodCol; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(-24, -4); ctx.lineTo(-14, 9); ctx.lineTo(-3, -2)
  ctx.lineTo(0, 11); ctx.lineTo(3, -2); ctx.lineTo(14, 9); ctx.lineTo(24, -4); ctx.closePath()
  ctx.fill(); ctx.stroke()
  ctx.fillStyle = skullPink
  for (const [bx, by] of [[-14, 10], [0, 12], [14, 10]]) {
    ctx.beginPath(); ctx.arc(bx, by, 3.4, 0, TAU); ctx.fill(); ctx.stroke()
  }
  ctx.restore()

  ctx.save()
  ctx.translate(CX + 82, 186)
  ctx.strokeStyle = '#09090b'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(-6, 4); ctx.quadraticCurveTo(8, 2, 12, -9); ctx.stroke()
  ctx.fillStyle = hoodCol; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.moveTo(12, -15); ctx.lineTo(6, -7); ctx.lineTo(17, -7); ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.restore()

  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + phase * 0.5
    const [hx, hy] = pt(a, 109)
    if (i % 2 === 0) drawHeart(ctx, hx, hy, 7.2, Math.sin(phase + i) * 0.25, pink, true)
    else star4(ctx, hx, hy, 5.8, phase + i, '#c084fc', 0.92)
  }
}

function drawMyMelody(ctx, preset, phase) {
  const [pink, white, yellow] = preset.colors
  // Rendinha ondulada delicada ao redor do anel
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24 + phase * 0.15
    const [lx, ly] = pt(a, 102)
    ctx.fillStyle = '#fff1f2'
    ctx.strokeStyle = '#f472b6'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.arc(lx, ly, 4.2, 0, TAU)
    ctx.fill()
    ctx.stroke()
  }
  drawSoftRing(ctx, { outerCol: pink, midCol: '#fbcfe8', innerCol: white, strokeCol: '#9d174d', radius: 95, width: 11.5, glowCol: pink, glowBlur: 12 })

  // Orelha esquerda erguida (sem corte no topo) + orelha direita dobradinha charmosa
  ctx.save()
  ctx.translate(CX - 36, 28)
  ctx.rotate(-0.22 + Math.sin(phase) * 0.05)
  ctx.fillStyle = pink
  ctx.strokeStyle = '#831843'
  ctx.lineWidth = 1.9
  ctx.beginPath()
  ctx.ellipse(0, -5, 11.5, 18.5, 0, 0, TAU)
  ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#fff1f2'
  ctx.beginPath(); ctx.ellipse(0, -4, 6, 12.5, 0, 0, TAU); ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.translate(CX + 38, 28)
  ctx.rotate(0.24 - Math.sin(phase) * 0.05)
  ctx.fillStyle = pink
  ctx.strokeStyle = '#831843'
  ctx.lineWidth = 1.9
  ctx.beginPath(); ctx.ellipse(0, -4, 12, 17, 0, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.beginPath(); ctx.ellipse(11, -11, 13, 9.5, 0.5, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.restore()

  // Flor branca clássica com miolo amarelo + laço na base
  drawCuteFlower(ctx, CX - 42, 32, 11.5, white, yellow, phase * 0.4, '#831843')
  drawSatinBow(ctx, CX, 215, 0.9, 0, '#f472b6', '#fbcfe8', '#be185d', phase)
  drawSparkleOrbit(ctx, 5, 110, -phase, white, 5.2)
}

function drawCinnamoroll(ctx, preset, phase) {
  const [white, sky, pink] = preset.colors
  drawSoftRing(ctx, { outerCol: '#e0f2fe', midCol: white, innerCol: sky, strokeCol: '#0369a1', radius: 95, width: 11, glowCol: sky, glowBlur: 14 })

  // Orelhas brancas longas batendo suavemente nas laterais
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 90, 96)
    ctx.rotate(side * (0.28 + Math.sin(phase * 2 + side) * 0.08))
    ctx.fillStyle = white
    ctx.strokeStyle = '#0284c7'
    ctx.lineWidth = 1.9
    ctx.beginPath()
    ctx.ellipse(side * 12, 14, 15, 31, side * 0.25, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = hexToRgba(pink, 0.45)
    ctx.beginPath()
    ctx.ellipse(side * 12, 15, 7, 17, side * 0.25, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  // Nuvens azul-celeste macias na base + lacinho azul no topo
  const bob = Math.sin(phase) * 2
  fluffyCloud(ctx, CX - 46, 206 + bob, 1.05, white, '#bae6fd', '#0284c7')
  fluffyCloud(ctx, CX + 46, 206 - bob, 1.05, white, '#bae6fd', '#0284c7')
  drawSatinBow(ctx, CX, 25, 0.92, 0, sky, '#e0f2fe', '#0284c7', phase)
  drawSparkleOrbit(ctx, 6, 108, phase, '#fde047', 5.8)
}

function drawPompompurin(ctx, preset, phase) {
  const [butter, brown, amber] = preset.colors
  drawSoftRing(ctx, { outerCol: butter, midCol: '#fef3c7', innerCol: amber, strokeCol: brown, radius: 96, width: 12, glowCol: amber, glowBlur: 11 })

  // Orelhinhas caídas amarelas amanteigadas nas laterais superiores
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 80, 56)
    ctx.rotate(side * (0.55 + Math.sin(phase) * 0.05))
    ctx.fillStyle = butter
    ctx.strokeStyle = brown
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(side * 6, 12, 12.5, 22, 0, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  // Boina marrom icônica com cabinho no topo
  ctx.save()
  ctx.translate(CX, 24 + Math.sin(phase) * 1.4)
  ctx.fillStyle = brown
  ctx.strokeStyle = '#451a03'
  ctx.lineWidth = 1.9
  ctx.beginPath()
  ctx.ellipse(0, 3, 27, 11.5, 0, 0, TAU)
  ctx.fill(); ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(-3.5, -13, 7, 7, 2.5)
  ctx.fill(); ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.2)'
  ctx.beginPath(); ctx.ellipse(-7, 0, 10, 3.2, -0.1, 0, TAU); ctx.fill()
  ctx.restore()

  // Estrelinhas doces na base
  drawSparkleOrbit(ctx, 6, 108, phase, amber, 5.6)
}

function drawPochacco(ctx, preset, phase) {
  const [white, black, red] = preset.colors
  drawSoftRing(ctx, { outerCol: white, midCol: '#f1f5f9', innerCol: red, strokeCol: '#18181b', radius: 96, width: 11.5, glowCol: '#7dd3fc', glowBlur: 11 })

  // Tufinho preto no topo + orelhas pretas caídas
  ctx.save()
  ctx.translate(CX, 22)
  ctx.fillStyle = black
  ctx.beginPath()
  ctx.moveTo(-6, 5); ctx.quadraticCurveTo(0, -10, 5, 4); ctx.closePath(); ctx.fill()
  ctx.restore()

  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 78, 54)
    ctx.rotate(side * (0.58 + Math.sin(phase + side) * 0.06))
    ctx.fillStyle = black
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.ellipse(side * 5, 13, 11.5, 22, 0, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  // Bandana / laço vermelho esportivo na base + patinhas nas bordas
  drawSatinBow(ctx, CX, 215, 0.94, 0, red, '#fca5a5', '#991b1b', phase)
  for (const side of [-1, 1]) {
    const px = CX + side * 66
    const py = 198 + Math.sin(phase * 2 + side) * 2
    ctx.fillStyle = black
    ctx.beginPath(); ctx.arc(px, py + 2, 4.4, 0, TAU); ctx.fill()
    for (const dx of [-4, 0, 4]) {
      ctx.beginPath(); ctx.arc(px + dx, py - 4 + Math.abs(dx) * 0.35, 1.8, 0, TAU); ctx.fill()
    }
  }
  drawSparkleOrbit(ctx, 5, 109, phase, '#7dd3fc', 5.2)
}

export function drawSanrioDecor(ctx, preset, phase) {
  switch (preset.motif) {
    case 'sanrio_kitty': return drawHelloKitty(ctx, preset, phase)
    case 'sanrio_kuromi': return drawKuromi(ctx, preset, phase)
    case 'sanrio_melody': return drawMyMelody(ctx, preset, phase)
    case 'sanrio_cinnamoroll': return drawCinnamoroll(ctx, preset, phase)
    case 'sanrio_purin': return drawPompompurin(ctx, preset, phase)
    case 'sanrio_pochacco': return drawPochacco(ctx, preset, phase)
  }
}
