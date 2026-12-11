import { TAU, hexToRgba, taperedArc } from './core.js'
import { drawAuraHalo, drawPaintedMist, drawBeveledRing, RING_R } from './crest_core.js'

function traceHollowMaskShape(ctx) {
  // Silhueta em pé fiel à referência: bochechas médias afunilando em queixo estreito em V
  ctx.beginPath()
  ctx.moveTo(0, -31)
  ctx.bezierCurveTo(16, -31, 22, -16, 20, -2)
  ctx.bezierCurveTo(18, 11, 10, 22, 2.5, 31)
  ctx.quadraticCurveTo(0, 33, -2.5, 31)
  ctx.bezierCurveTo(-10, 22, -18, 11, -20, -2)
  ctx.bezierCurveTo(-22, -16, -16, -31, 0, -31)
  ctx.closePath()
}

function drawUprightHollowMask(ctx, crimson, bone) {
  ctx.save()
  ctx.translate(46, 56)
  ctx.rotate(-0.05)
  ctx.scale(1.08, 1.08)

  // Sombra + base branca-osso com sombreamento sutil nas bordas
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.65)'
  ctx.shadowBlur = 10
  traceHollowMaskShape(ctx)
  ctx.fillStyle = '#09090b'
  ctx.fill()
  ctx.restore()

  const og = ctx.createRadialGradient(-3, -10, 4, 0, 2, 34)
  og.addColorStop(0, '#ffffff')
  og.addColorStop(0.66, bone)
  og.addColorStop(0.9, '#cbd5e1')
  og.addColorStop(1, '#94a3b8')
  traceHollowMaskShape(ctx)
  ctx.fillStyle = og
  ctx.fill()

  // Tudo interno recortado na silhueta da máscara para listras e dentes seguirem a borda exata
  ctx.save()
  traceHollowMaskShape(ctx)
  ctx.clip()

  // 2 listras vermelho-vinho simétricas verticais (uma sobre cada olho, descendo até o queixo)
  ctx.fillStyle = '#5c0a12'
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(s * 6, -33)
    ctx.lineTo(s * 14, -33)
    ctx.quadraticCurveTo(s * 11, -12, s * 11.5, -3)
    ctx.quadraticCurveTo(s * 12, 11, s * 10, 32)
    ctx.lineTo(s * 5.2, 32)
    ctx.quadraticCurveTo(s * 6.8, 10, s * 6.5, -4)
    ctx.quadraticCurveTo(s * 6.5, -14, s * 6, -33)
    ctx.closePath()
    ctx.fill()
  }

  // Ponte nasal branca em V entre os olhos
  ctx.fillStyle = '#e2e8f0'
  ctx.beginPath()
  ctx.moveTo(-2.5, -6)
  ctx.lineTo(0, 4)
  ctx.lineTo(2.5, -6)
  ctx.strokeStyle = '#64748b'
  ctx.lineWidth = 1.1
  ctx.stroke()

  // Dentes cerrados brancos entrelaçados em zigue-zague (sem fundo preto aberto!)
  // Arcada da mandíbula vai de x = -17 até +17 formando dentes pontudos encaixados
  const peaks = [-16, -12, -8, -4.5, -1.5, 1.5, 4.5, 8, 12, 16]
  const yCurve = (x) => 12 + (1 - (x / 17) ** 2) * 5.5

  // Dentes inferiores subindo (raiz na mandíbula inferior, pontas entrando nos vãos superiores)
  for (let i = 0; i < peaks.length - 1; i++) {
    const x0 = peaks[i]
    const x1 = peaks[i + 1]
    const xm = (x0 + x1) * 0.5
    const yBase = yCurve(xm) + 8.5
    const yTip = yCurve(xm) - 2.2
    ctx.fillStyle = '#f8fafc'
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(x0, yBase)
    ctx.quadraticCurveTo(x0 + 0.5, yTip + 3, xm, yTip)
    ctx.quadraticCurveTo(x1 - 0.5, yTip + 3, x1, yBase)
    ctx.lineTo(xm, yBase + 2.5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }

  // Dentes superiores descendo sobrepostos nos intervalos
  for (let i = 0; i < peaks.length - 1; i++) {
    const x0 = peaks[i]
    const x1 = peaks[i + 1]
    const xm = (x0 + x1) * 0.5
    const yRoot = yCurve(xm) - 7.5
    const yTip = yCurve(xm) + 3.2
    const dg = ctx.createLinearGradient(xm, yRoot, xm, yTip)
    dg.addColorStop(0, '#ffffff')
    dg.addColorStop(0.75, '#f8fafc')
    dg.addColorStop(1, '#cbd5e1')
    ctx.fillStyle = dg
    ctx.strokeStyle = '#1e293b'
    ctx.lineWidth = 0.95
    ctx.beginPath()
    ctx.moveTo(x0 + 0.3, yRoot)
    ctx.quadraticCurveTo(x0 + 0.8, yTip - 2.5, xm, yTip)
    ctx.quadraticCurveTo(x1 - 0.8, yTip - 2.5, x1 - 0.3, yRoot)
    ctx.quadraticCurveTo(xm, yRoot + 1.5, x0 + 0.3, yRoot)
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()

  // Olhos Hollow estreitos e afiados sobre as listras (esclerótica preta + íris amarela pequena)
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.fillStyle = '#09090b'
    ctx.strokeStyle = '#94a3b8'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(s * 2.2, -5.5)
    ctx.quadraticCurveTo(s * 9.5, -10.5, s * 16, -7.2)
    ctx.quadraticCurveTo(s * 11, -1.5, s * 2.2, -5.5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#facc15'
    ctx.beginPath()
    ctx.arc(s * 9.2, -6.2, 1.8, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  // Contorno externo nítido da máscara
  traceHollowMaskShape(ctx)
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2.1
  ctx.stroke()

  ctx.restore()
}

export function drawIchigoHollowRework(ctx, preset, phase) {
  const [crimson, black, bone] = preset.colors
  drawAuraHalo(ctx, { color: crimson, innerR: 84, outerR: 124, alpha: 0.52 })
  drawPaintedMist(ctx, phase, { primary: crimson, secondary: black, count: 6, baseR: 99, spread: 16, alpha: 0.5 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 10, light: '#71717a', mid: black, dark: '#09090b',
    glowColor: crimson, glowAlpha: 0.55
  })
  for (const offset of [0, Math.PI]) {
    taperedArc(ctx, phase + offset, 1.5, 101, 14, crimson, crimson, 12)
    taperedArc(ctx, phase + offset + 0.08, 1.25, 101, 7.5, '#09090b', '#09090b', 0)
  }

  // Tensa Zangetsu (Bankai) detalhada no flanco direito
  ctx.save()
  ctx.translate(212, 126)
  ctx.rotate(0.14)
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(-4, -34)
  ctx.quadraticCurveTo(-7, 16, -2, 68)
  ctx.lineTo(4, 56)
  ctx.quadraticCurveTo(3, 12, 4, -34)
  ctx.closePath()
  ctx.fillStyle = '#18181b'
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = '#e4e4e7'
  ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(-3.8, -32); ctx.quadraticCurveTo(-6.2, 16, -2, 66); ctx.stroke()
  ctx.fillStyle = '#09090b'; ctx.strokeStyle = crimson; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.roundRect(-13, -39, 26, 6, 2); ctx.fill(); ctx.stroke()
  ctx.fillStyle = crimson
  ctx.beginPath(); ctx.roundRect(-4, -63, 8, 24, 2); ctx.fill(); ctx.stroke()
  ctx.strokeStyle = '#09090b'; ctx.lineWidth = 1.6
  for (let y = -60; y < -42; y += 5) {
    ctx.beginPath(); ctx.moveTo(-4, y); ctx.lineTo(4, y + 3); ctx.stroke()
  }
  const chainSway = Math.sin(phase) * 3
  for (let c = 0; c < 4; c++) {
    ctx.strokeStyle = '#d4d4d8'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.ellipse(chainSway * (c * 0.4), -68 - c * 6.5, 3, 4.4, c % 2 ? 0.3 : -0.3, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()

  drawUprightHollowMask(ctx, crimson, bone)
}
