import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, drawFlower
} from './core.js'
import { drawAuraHalo, drawBeveledRing, metalGrad, RING_R } from './crest_core.js'

function drawKitsuneFlame(ctx, x, y, scale, cOuter, cInner) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  glowOrb(ctx, 0, -2, 16, cInner, cOuter, 0.72)
  ctx.fillStyle = cOuter
  ctx.beginPath()
  ctx.moveTo(0, -16)
  ctx.bezierCurveTo(9, -6, 10, 8, 0, 10)
  ctx.bezierCurveTo(-10, 8, -9, -6, 0, -16)
  ctx.fill()
  ctx.fillStyle = cInner
  ctx.beginPath()
  ctx.moveTo(0, -9)
  ctx.bezierCurveTo(5, -2, 5, 6, 0, 7)
  ctx.bezierCurveTo(-5, 6, -5, -2, 0, -9)
  ctx.fill()
  ctx.restore()
}

function drawKitsuneMask(ctx, preset) {
  const [ivory, crimson, gold] = preset.colors
  drawAuraHalo(ctx, { color: crimson, innerR: 84, outerR: 120, alpha: 0.38 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 10, light: '#ffffff', mid: '#e2e8f0', dark: '#334155',
    glowColor: crimson, glowAlpha: 0.35
  })
  // Faixa carmesim e filete dourado envolvendo o anel
  taperedArc(ctx, Math.PI * 0.12, Math.PI * 0.76, 97, 8, hexToRgba(crimson, 0.9), crimson, 6)
  taperedArc(ctx, Math.PI * 0.22, Math.PI * 0.56, 101, 2.5, gold, gold, 4)

  // Borlas vermelhas com nó dourado nas laterais
  for (const side of [-1, 1]) {
    const tx = CX + side * 99
    const ty = 136
    ctx.strokeStyle = crimson
    ctx.lineWidth = 3.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(tx, ty)
    ctx.lineTo(tx, ty + 14)
    ctx.stroke()
    ctx.fillStyle = gold
    ctx.strokeStyle = '#78350f'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(tx, ty + 15, 4, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = crimson
    ctx.lineWidth = 2.2
    for (const dx of [-3, 0, 3]) {
      ctx.beginPath()
      ctx.moveTo(tx + dx * 0.4, ty + 18)
      ctx.lineTo(tx + dx, ty + 31)
      ctx.stroke()
    }
  }

  // Chamas espirituais kitsunebi e sakura no lado oposto
  drawKitsuneFlame(ctx, 36, 60, 0.95, '#38bdf8', '#e0f2fe')
  drawKitsuneFlame(ctx, 22, 92, 0.72, gold, '#ffffff')
  drawFlower(ctx, 56, 36, 9.5, 5, '#fbcfe8', gold, 0.2)
  drawFlower(ctx, 198, 178, 8.5, 5, '#fbcfe8', gold, -0.3)

  // Máscara Kitsune tradicional esculpida no topo direito
  ctx.save()
  ctx.translate(178, 52)
  ctx.rotate(0.32)
  // Orelhas de raposa com interior escarlate
  for (const s of [-1, 1]) {
    ctx.fillStyle = ivory
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(s * 7, -10)
    ctx.lineTo(s * 18, -36)
    ctx.lineTo(s * 24, -6)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = crimson
    ctx.beginPath()
    ctx.moveTo(s * 10, -11)
    ctx.lineTo(s * 17, -28)
    ctx.lineTo(s * 20, -9)
    ctx.closePath()
    ctx.fill()
  }
  // Rosto da máscara com gradiente e contorno
  const mg = ctx.createRadialGradient(-4, -4, 3, 0, 4, 28)
  mg.addColorStop(0, '#ffffff')
  mg.addColorStop(0.75, ivory)
  mg.addColorStop(1, '#cbd5e1')
  ctx.fillStyle = mg
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(0, -14)
  ctx.bezierCurveTo(22, -14, 27, -2, 22, 8)
  ctx.quadraticCurveTo(13, 24, 0, 29)
  ctx.quadraticCurveTo(-13, 24, -22, 8)
  ctx.bezierCurveTo(-27, -2, -22, -14, 0, -14)
  ctx.fill()
  ctx.stroke()

  // Marca sagrada na testa
  ctx.fillStyle = crimson
  ctx.beginPath()
  ctx.moveTo(0, -11)
  ctx.lineTo(4.5, -5)
  ctx.lineTo(0, 1)
  ctx.lineTo(-4.5, -5)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = gold
  ctx.beginPath()
  ctx.arc(0, -5, 1.7, 0, TAU)
  ctx.fill()

  // Olhos ferozes delineados + marcas kumadori
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#09090b'
    ctx.beginPath()
    ctx.moveTo(s * 4, 1)
    ctx.quadraticCurveTo(s * 11, -5, s * 17, -2)
    ctx.quadraticCurveTo(s * 12, 5, s * 4, 1)
    ctx.fill()
    ctx.fillStyle = gold
    ctx.beginPath()
    ctx.ellipse(s * 10.5, 0, 2.8, 1.5, s * -0.2, 0, TAU)
    ctx.fill()
    // Pintura vermelha na bochecha
    ctx.strokeStyle = crimson
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(s * 7, 8)
    ctx.lineTo(s * 16, 13)
    ctx.moveTo(s * 5, 12)
    ctx.lineTo(s * 13, 17)
    ctx.stroke()
  }
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.arc(0, 22, 2.1, 0, TAU)
  ctx.fill()
  ctx.restore()
}

function drawShuriken(ctx, x, y, r, rot, light, dark, accent) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1.8
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4
    const xTip = Math.cos(a) * r
    const yTip = Math.sin(a) * r
    const aMid = a + Math.PI / 4
    const xIn = Math.cos(aMid) * (r * 0.34)
    const yIn = Math.sin(aMid) * (r * 0.34)
    if (i === 0) ctx.moveTo(xTip, yTip)
    else ctx.lineTo(xTip, yTip)
    ctx.lineTo(xIn, yIn)
  }
  ctx.closePath()
  ctx.fillStyle = metalGrad(ctx, -r, -r, r, r, light, dark, '#1e293b')
  ctx.fill()
  ctx.stroke()
  // Furo central com aro vermelho
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.24, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.14, 0, TAU)
  ctx.fill()
  ctx.restore()
}

function drawKunai(ctx, x, y, rot, scale, light, dark, accent) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(scale, scale)

  // Lâmina losangular chanfrada em dois tons
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1.8
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(0, -21)
  ctx.lineTo(6.8, -5)
  ctx.lineTo(0, 2)
  ctx.lineTo(-6.8, -5)
  ctx.closePath()
  ctx.fillStyle = dark
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = light
  ctx.beginPath()
  ctx.moveTo(0, -21)
  ctx.lineTo(0, 2)
  ctx.lineTo(-6.8, -5)
  ctx.closePath()
  ctx.fill()

  // Cabo enfaixado + detalhe vermelho + argola traseira
  ctx.fillStyle = '#f8fafc'
  ctx.fillRect(-2.4, 2, 4.8, 12)
  ctx.strokeRect(-2.4, 2, 4.8, 12)
  ctx.fillStyle = accent
  ctx.fillRect(-2.4, 6, 4.8, 3.5)

  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.arc(0, 18, 4.5, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = light
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.restore()
}

function drawNinjaTools(ctx, preset, phase) {
  const [steelLight, steelDark, crimson] = preset.colors
  drawAuraHalo(ctx, { color: crimson, innerR: 84, outerR: 120, alpha: 0.36 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 9.5, light: steelLight, mid: steelDark, dark: '#09090b',
    notches: 6, glowColor: crimson, glowAlpha: 0.35
  })
  // Rastros de vento cortante girando em órbita
  taperedArc(ctx, phase, 1.5, 102, 8, hexToRgba('#f8fafc', 0.55), '#e2e8f0', 8)
  taperedArc(ctx, phase + Math.PI, 1.5, 102, 8, hexToRgba(crimson, 0.55), crimson, 8)

  // 3 shurikens girando no próprio eixo em órbita
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + phase
    const [sx, sy] = pt(a, 103)
    drawShuriken(ctx, sx, sy, 14.5, a + phase * 3, steelLight, steelDark, crimson)
  }

  // 3 kunais girando continuamente sem tocar a borda externa (loop perfeito em 2*phase)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI / 3 + phase
    const [kx, ky] = pt(a, 100)
    drawKunai(ctx, kx, ky, phase * 2 + i * 2.1, 0.86, '#ffffff', steelDark, crimson)
  }
}

export function drawAnimeRework(ctx, preset, phase) {
  switch (preset.motif) {
    case 'kitsune':
      drawKitsuneMask(ctx, preset)
      return true
    case 'ninja_tools':
      drawNinjaTools(ctx, preset, phase)
      return true
    default:
      return false
  }
}
