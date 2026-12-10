import { CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb } from './core.js'
import { drawAuraHalo, drawBeveledRing, drawFacetedGem, RING_R } from './crest_core.js'

function drawShimenawaTwist(ctx, gold, crimson) {
  const count = 18
  for (let i = 0; i <= count; i++) {
    const a = Math.PI * 0.14 + (i / count) * Math.PI * 0.72
    const [x, y] = pt(a, RING_R + 1)
    const bulge = 5.4 + Math.sin((i / count) * Math.PI) * 2.2
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a + Math.PI / 2 + 0.42)
    ctx.fillStyle = i % 3 === 0 ? gold : i % 2 === 0 ? '#fef3c7' : '#d6d3d1'
    ctx.strokeStyle = '#270505'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.ellipse(0, 0, bulge * 0.75, bulge, 0, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  drawFacetedGem(ctx, CX, 217, 7, 9.5, {
    light: '#fef08a', mid: crimson, dark: '#450a0a', glow: gold, shape: 'hex'
  })
}

function drawOniTassel(ctx, x, y, rot, crimson, gold) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.strokeStyle = '#450a0a'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 12); ctx.stroke()
  ctx.strokeStyle = crimson
  ctx.lineWidth = 2.8
  ctx.stroke()
  ctx.fillStyle = gold
  ctx.strokeStyle = '#451a03'
  ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.arc(0, 14, 4.6, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.strokeStyle = crimson
  ctx.lineWidth = 2.2
  for (const dx of [-4, -1.3, 1.3, 4]) {
    ctx.beginPath(); ctx.moveTo(dx * 0.35, 18); ctx.lineTo(dx, 32); ctx.stroke()
  }
  ctx.restore()
}

function drawOniMaskSculpt(ctx, crimson, gold, ivory) {
  ctx.save()
  ctx.translate(CX, 44)
  ctx.scale(1.28, 1.28)

  // Crina negra selvagem e orelhas pontudas simétricas corretamente posicionadas no topo
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#09090b'
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(s * 14, -14)
    ctx.quadraticCurveTo(s * 34, -22, s * 37, -6)
    ctx.quadraticCurveTo(s * 28, -2, s * 22, 8)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#7f1d1d'
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(s * 19, -5)
    ctx.lineTo(s * 31, -13)
    ctx.lineTo(s * 22, 6)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }

  // Chifres curvos robustos de Oni com anéis esculpidos
  for (const s of [-1, 1]) {
    const hg = ctx.createLinearGradient(s * 9, -10, s * 26, -34)
    hg.addColorStop(0, '#78350f')
    hg.addColorStop(0.45, gold)
    hg.addColorStop(1, '#fef9c3')
    ctx.fillStyle = hg
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(s * 6, -15)
    ctx.bezierCurveTo(s * 22, -16, s * 32, -23, s * 20, -34)
    ctx.bezierCurveTo(s * 21, -24, s * 15, -21, s * 15, -11)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = 'rgba(9,9,11,0.62)'
    ctx.lineWidth = 1.3
    for (const [x1, y1, x2, y2] of [[11, -16, 16, -21], [16, -20, 22, -25], [19, -24, 23, -29]]) {
      ctx.beginPath(); ctx.moveTo(s * x1, y1); ctx.lineTo(s * x2, y2); ctx.stroke()
    }
  }

  // Rosto angular e musculoso do Oni (têmporas largas, maçãs salientes, queixo forte)
  const fg = ctx.createRadialGradient(0, -4, 2, 0, 2, 28)
  fg.addColorStop(0, '#f87171')
  fg.addColorStop(0.48, crimson)
  fg.addColorStop(1, '#450a0a')
  ctx.fillStyle = fg
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2.1
  ctx.beginPath()
  ctx.moveTo(0, -18)
  ctx.bezierCurveTo(16, -18, 25, -10, 23, 0)
  ctx.bezierCurveTo(22, 10, 16, 18, 10, 22)
  ctx.quadraticCurveTo(0, 27, -10, 22)
  ctx.bezierCurveTo(-16, 18, -22, 10, -23, 0)
  ctx.bezierCurveTo(-25, -10, -16, -18, 0, -18)
  ctx.fill()
  ctx.stroke()

  // Sombras e sulcos profundos de fúria na testa e têmporas
  ctx.strokeStyle = '#270505'
  ctx.lineWidth = 1.7
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-6, -14); ctx.quadraticCurveTo(0, -10, 6, -14)
  ctx.moveTo(-3, -10); ctx.lineTo(0, -5); ctx.lineTo(3, -10)
  ctx.stroke()

  // Sobrancelhas ferozes em V + olhos dourados incandescentes
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#09090b'
    ctx.beginPath()
    ctx.moveTo(s * 2.5, -4)
    ctx.quadraticCurveTo(s * 11, -12, s * 19, -7)
    ctx.quadraticCurveTo(s * 14, 1, s * 2.5, -1)
    ctx.closePath()
    ctx.fill()

    // Sombra escura da órbita + olho dourado feroz
    ctx.fillStyle = '#18181b'
    ctx.beginPath()
    ctx.ellipse(s * 10, -3.5, 5.8, 3.2, s * -0.28, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#fde047'
    ctx.beginPath()
    ctx.ellipse(s * 10, -3.5, 4.4, 2.2, s * -0.28, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#09090b'
    ctx.fillRect(s * 10 - 0.7, -5.5, 1.4, 4)

    // Vinco das maçãs do rosto e bigode/ruga nasal
    ctx.strokeStyle = '#270505'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(s * 5, 4); ctx.quadraticCurveTo(s * 14, 5, s * 18, 10)
    ctx.stroke()
    ctx.strokeStyle = '#fca5a5'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(s * 16, 1); ctx.quadraticCurveTo(s * 11, 4.5, s * 6, 3.5)
    ctx.stroke()
  }

  // Nariz feroz sombreado
  ctx.fillStyle = '#7f1d1d'
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(0, -2); ctx.lineTo(4.6, 4.5); ctx.lineTo(0, 6.2); ctx.lineTo(-4.6, 4.5); ctx.closePath()
  ctx.fill(); ctx.stroke()

  // Boca demoníaca larga e arqueada com presas longas de marfim
  ctx.fillStyle = '#09090b'
  ctx.strokeStyle = '#270505'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-16, 9.5)
  ctx.quadraticCurveTo(0, 6.8, 16, 9.5)
  ctx.quadraticCurveTo(13, 21, 0, 21.5)
  ctx.quadraticCurveTo(-13, 21, -16, 9.5)
  ctx.fill(); ctx.stroke()

  ctx.fillStyle = ivory
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1
  for (const fx of [-10.5, 10.5]) {
    ctx.beginPath()
    ctx.moveTo(fx - 2.6, 19.5); ctx.lineTo(fx, 10); ctx.lineTo(fx + 2.6, 19.5)
    ctx.closePath(); ctx.fill(); ctx.stroke()
  }
  for (const fx of [-6.8, 6.8]) {
    ctx.beginPath()
    ctx.moveTo(fx - 2.2, 9); ctx.lineTo(fx, 16.5); ctx.lineTo(fx + 2.2, 9)
    ctx.closePath(); ctx.fill(); ctx.stroke()
  }
  for (const dx of [-3, 0, 3]) {
    ctx.fillRect(dx - 1.1, 9.1, 2.2, 3)
    ctx.fillRect(dx - 1.1, 16.6, 2.2, 3)
  }
  ctx.restore()
}

export function drawHannyaOniMask(ctx, preset, phase) {
  const [crimson, gold, ivory] = preset.colors
  drawAuraHalo(ctx, { color: crimson, innerR: 84, outerR: 124, alpha: 0.52 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 10, light: gold, mid: '#7f1d1d', dark: '#18181b',
    glowColor: crimson, glowAlpha: 0.45
  })
  taperedArc(ctx, phase * 0.4, 2.2, 101, 14, hexToRgba(crimson, 0.72), crimson, 12)
  taperedArc(ctx, phase * 0.4 + Math.PI, 2.2, 101, 14, hexToRgba('#991b1b', 0.72), crimson, 10)

  drawShimenawaTwist(ctx, gold, crimson)
  const sway = Math.sin(phase * 1.5) * 0.12
  drawOniTassel(ctx, 25, 148, sway + 0.16, crimson, gold)
  drawOniTassel(ctx, 215, 148, -sway - 0.16, crimson, gold)

  // Chamas espirituais onibi equilibradas nos dois flancos
  for (const [hx, hy, col] of [[22, 94, '#38bdf8'], [218, 94, gold]]) {
    glowOrb(ctx, hx, hy + Math.sin(phase * 2) * 3, 13, '#ffffff', col, 0.88)
  }
  drawOniMaskSculpt(ctx, crimson, gold, ivory)
}
