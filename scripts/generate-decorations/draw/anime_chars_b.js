import {
  CX, CY, TAU, pt, hexToRgba, drawRing, taperedArc, star4, star5, drawButterfly, glowOrb
} from './core.js'
import { drawLightning } from './energy.js'
import { drawAuraHalo, drawPaintedMist, drawBeveledRing, metalGrad, RING_R } from './crest_core.js'

function drawYoyo(ctx, x, y, sway, metal, blue) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(sway)
  ctx.strokeStyle = '#f8fafc'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, -24)
  ctx.lineTo(0, -9)
  ctx.stroke()
  ctx.fillStyle = metal
  ctx.strokeStyle = '#0f172a'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0, TAU)
  ctx.fill()
  ctx.stroke()
  star4(ctx, 0, 0, 8, 0, blue, 0.95)
  star4(ctx, 0, 0, 6.5, Math.PI / 4, blue, 0.95)
  ctx.restore()
}

function drawKillua(ctx, preset, phase, rng) {
  const [navy, cyan, silver] = preset.colors
  // Gola azul-marinho e branca com raios elétricos Kanmuru
  drawRing(ctx, 96, 13, navy, 0.98, 4)
  drawRing(ctx, 91, 3.5, '#f8fafc', 0.95, 2)
  drawLightning(ctx, { colors: [cyan, '#ffffff', '#0284c7'] }, phase, rng)
  const sway = Math.sin(phase * 1.5) * 0.14
  drawYoyo(ctx, 21, 136, sway, silver, '#2563eb')
  drawYoyo(ctx, 219, 136, -sway, silver, '#2563eb')
}

function drawJotaro(ctx, preset, phase) {
  const [black, gold, starPurple] = preset.colors
  // Gola alta gakuran preta + corrente de elos dourados grossa na lateral e base
  drawRing(ctx, 96, 13, black, 0.98, 4)
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * 0.18 + (i / 11) * Math.PI * 0.72
    const [lx, ly] = pt(a, 100)
    ctx.save()
    ctx.translate(lx, ly)
    ctx.rotate(a + Math.PI / 2)
    ctx.strokeStyle = '#78350f'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.ellipse(0, 0, 8, 4.5, 0, 0, TAU)
    ctx.stroke()
    ctx.strokeStyle = gold
    ctx.lineWidth = 2.8
    ctx.stroke()
    ctx.restore()
  }
  // Broche de estrela dourada (esq) e plaquinha dourada (dir) no topo
  star5(ctx, 44, 48, 12, -0.2, gold)
  ctx.fillStyle = gold
  ctx.strokeStyle = '#78350f'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.roundRect(184, 40, 18, 13, 3)
  ctx.fill()
  ctx.stroke()
  taperedArc(ctx, Math.PI * 0.15 + Math.sin(phase) * 0.08, Math.PI * 0.7, 105, 11, hexToRgba(starPurple, 0.8), gold, 12)
}

function drawShinobu(ctx, preset, phase) {
  const [ivory, teal, lilac] = preset.colors
  // Padrão orgânico de asa de borboleta (branco -> turquesa -> lilás) no anel
  drawRing(ctx, 96, 14, '#09090b', 0.98, 2)
  taperedArc(ctx, 0, Math.PI * 1.0, 96, 12, ivory, '', 0)
  taperedArc(ctx, Math.PI, Math.PI * 1.0, 96, 12, ivory, '', 0)
  taperedArc(ctx, Math.PI * 0.65, Math.PI * 0.7, 98, 11, teal, teal, 6)
  taperedArc(ctx, -Math.PI * 0.35, Math.PI * 0.7, 98, 11, lilac, lilac, 6)
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16
    const [x1, y1] = pt(a, 91)
    const [x2, y2] = pt(a, 102)
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  // Presilha de borboleta kanzashi detalhada no topo direito + borboletinhas
  drawButterfly(ctx, 184, 46, 22, 0.4 + phase * 0.5, 0.45, lilac, teal)
  drawButterfly(ctx, 36, 180, 12, phase * 2, -0.4, teal, '#ffffff')
  drawButterfly(ctx, 204, 180, 11, phase * 2 + 1, 0.4, lilac, '#ffffff')
}

function drawGuts(ctx, preset, phase) {
  const [iron, crimson, steel] = preset.colors
  drawAuraHalo(ctx, { color: crimson, innerR: 84, outerR: 124, alpha: 0.48 })
  drawPaintedMist(ctx, phase, { primary: crimson, secondary: '#18181b', count: 5, baseR: 98, spread: 14, alpha: 0.44 })

  // Placas chanfradas da Armadura Berserker
  drawBeveledRing(ctx, {
    r: RING_R, width: 11, light: '#71717a', mid: iron, dark: '#09090b',
    notches: 10, glowColor: crimson, glowAlpha: 0.5
  })
  // Esporões angulares da armadura no flanco esquerdo e base
  for (const [a, len] of [[Math.PI * 0.72, 16], [Math.PI * 0.92, 19], [Math.PI * 1.12, 16], [Math.PI * 0.5, 15]]) {
    const [bx, by] = pt(a, RING_R + 2)
    ctx.save()
    ctx.translate(bx, by)
    ctx.rotate(a + Math.PI / 2)
    ctx.fillStyle = metalGrad(ctx, -6, 0, 6, -len, '#94a3b8', iron, '#09090b')
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(-6, 4); ctx.lineTo(0, -len); ctx.lineTo(6, 4); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.restore()
  }

  // Espada Dragonslayer imponente no flanco direito + capa esfarrapada na base
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#09090b'
    ctx.strokeStyle = '#3f3f46'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(CX + side * 46, 204)
    ctx.lineTo(CX + side * 66, 224)
    ctx.lineTo(CX + side * 44, 218)
    ctx.lineTo(CX + side * 28, 226)
    ctx.lineTo(CX + side * 22, 212)
    ctx.closePath()
    ctx.fill(); ctx.stroke()
  }
  ctx.save()
  ctx.translate(212, 122)
  ctx.rotate(0.08)
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2.2
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(0, -76)
  ctx.lineTo(13, -52)
  ctx.lineTo(11, 48)
  ctx.lineTo(-11, 48)
  ctx.lineTo(-13, -52)
  ctx.closePath()
  ctx.fillStyle = '#334155'
  ctx.fill()
  ctx.stroke()
  // Face clara chanfrada da lâmina + brilho metálico
  ctx.fillStyle = steel
  ctx.beginPath()
  ctx.moveTo(0, -76)
  ctx.lineTo(0, 48)
  ctx.lineTo(-11, 48)
  ctx.lineTo(-13, -52)
  ctx.closePath()
  ctx.fill()
  // Guarda + cabo com ataduras + pomo pesado
  ctx.fillStyle = '#18181b'
  ctx.fillRect(-15, 46, 30, 7)
  ctx.strokeRect(-15, 46, 30, 7)
  ctx.fillStyle = '#e2e8f0'
  ctx.fillRect(-4, 53, 8, 20)
  ctx.strokeRect(-4, 53, 8, 20)
  ctx.fillStyle = '#7f1d1d'
  ctx.fillRect(-4, 59, 8, 5)
  ctx.restore()

  // Marca do Sacrifício brilhante coroando o topo
  ctx.save()
  ctx.translate(CX, 25)
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  const traceBrand = () => {
    ctx.beginPath()
    ctx.moveTo(0, -17); ctx.lineTo(0, 17)
    ctx.moveTo(-10, -7); ctx.lineTo(10, 5)
    ctx.moveTo(10, -7); ctx.lineTo(-10, 5)
    ctx.moveTo(-8, 7); ctx.lineTo(0, 17); ctx.lineTo(8, 7)
  }
  traceBrand()
  ctx.stroke()
  ctx.strokeStyle = crimson
  ctx.shadowColor = crimson
  ctx.shadowBlur = 12
  ctx.lineWidth = 3.2
  traceBrand()
  ctx.stroke()
  ctx.restore()
  for (let i = 0; i < 6; i++) {
    const [fx, fy] = pt(Math.PI * 0.25 + (i / 5) * Math.PI * 0.5 + Math.sin(phase) * 0.04, 105)
    glowOrb(ctx, fx, fy, 4.8, '#fecdd3', crimson, 0.85)
  }
}

function drawEdward(ctx, preset, phase) {
  const [crimson, silver, gold] = preset.colors
  drawAuraHalo(ctx, { color: '#38bdf8', innerR: 84, outerR: 122, alpha: 0.44 })

  // Metade esquerda: casaco vermelho sombreado + gola
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 15
  ctx.beginPath(); ctx.arc(CX, CY, RING_R, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke()
  ctx.strokeStyle = crimson
  ctx.lineWidth = 11
  ctx.stroke()
  ctx.strokeStyle = '#fca5a5'
  ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.arc(CX, CY, RING_R - 3, Math.PI * 0.65, Math.PI * 1.35); ctx.stroke()

  // Metade direita: Automail metálico 3D com placas segmentadas e parafusos
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 15
  ctx.beginPath(); ctx.arc(CX, CY, RING_R, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke()
  ctx.strokeStyle = metalGrad(ctx, CX, 20, CX + 110, 220, '#ffffff', silver, '#475569')
  ctx.lineWidth = 11
  ctx.stroke()
  ctx.restore()

  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.36 + (i / 5) * Math.PI * 0.72
    const [x1, y1] = pt(a, 90)
    const [x2, y2] = pt(a, 103)
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 2.2
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
    const [rx, ry] = pt(a + 0.08, RING_R)
    ctx.fillStyle = '#0f172a'
    ctx.beginPath(); ctx.arc(rx, ry, 2.2, 0, TAU); ctx.fill()
  }

  // Relógio de bolso de Alquimista Federal maior à esquerda + engrenagem/pistão Automail à direita
  const sway = Math.sin(phase) * 0.1
  ctx.save()
  ctx.translate(23, 136)
  ctx.rotate(sway)
  ctx.strokeStyle = '#e2e8f0'
  ctx.lineWidth = 2.4
  ctx.setLineDash([3, 3])
  ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, -14); ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = metalGrad(ctx, -15, -15, 15, 15, '#ffffff', silver, '#475569')
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2.2
  ctx.beginPath(); ctx.arc(0, 0, 14.5, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, TAU); ctx.stroke()
  star5(ctx, 0, 0, 7.2, 0, '#0f172a')
  ctx.restore()

  // Pistão mecânico de Automail no flanco direito
  ctx.save()
  ctx.translate(216, 120)
  ctx.fillStyle = metalGrad(ctx, -6, -24, 6, 24, '#ffffff', silver, '#334155')
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.roundRect(-5, -24, 10, 48, 3); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#475569'
  ctx.beginPath(); ctx.roundRect(-7, -8, 14, 16, 3); ctx.fill(); ctx.stroke()
  ctx.restore()

  // Cruz Flamel dourada maior com asas e serpente no topo
  ctx.save()
  ctx.translate(CX, 24)
  ctx.fillStyle = gold
  ctx.strokeStyle = '#451a03'
  ctx.lineWidth = 1.8
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(s * 3, -6)
    ctx.quadraticCurveTo(s * 22, -16, s * 18, -2)
    ctx.lineTo(s * 3, 2)
    ctx.closePath()
    ctx.fill(); ctx.stroke()
  }
  ctx.strokeStyle = '#451a03'
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(0, 14); ctx.moveTo(-12, -7); ctx.lineTo(12, -7); ctx.stroke()
  ctx.strokeStyle = gold
  ctx.lineWidth = 3.6
  ctx.stroke()
  ctx.restore()

  // Relâmpagos zig-zag azul-ciano de transmutação na metade inferior
  taperedArc(ctx, Math.PI * 0.16 + phase * 0.4, Math.PI * 0.68, 105, 9, hexToRgba('#38bdf8', 0.85), '#38bdf8', 12)
  ctx.save()
  ctx.strokeStyle = '#e0f2fe'
  ctx.shadowColor = '#38bdf8'
  ctx.shadowBlur = 10
  ctx.lineWidth = 2.6
  ctx.beginPath()
  for (let i = 0; i <= 14; i++) {
    const u = i / 14
    const a = Math.PI * 0.18 + u * Math.PI * 0.64
    const j = Math.sin(phase * 4 + i * 2.3) * 6
    const [bx, by] = pt(a, 104 + j)
    if (i === 0) ctx.moveTo(bx, by)
    else ctx.lineTo(bx, by)
  }
  ctx.stroke()
  ctx.restore()
}

function drawSaitama(ctx, preset, phase) {
  const [yellow, red, white] = preset.colors
  // Traje amarelo com zíper central e capa branca atrás
  drawRing(ctx, 96, 13, '#09090b', 0.96, 2)
  drawRing(ctx, 96, 10.5, yellow, 0.98, 4)
  ctx.save()
  ctx.strokeStyle = white
  ctx.lineWidth = 10
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(CX, CY, 105, Math.PI * 1.18, Math.PI * 1.82)
  ctx.stroke()
  ctx.restore()
  // Botões brancos da capa no topo + luvas vermelhas nas duas laterais
  for (const s of [-1, 1]) {
    ctx.fillStyle = white
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.arc(CX + s * 62, 46, 6, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = red
    ctx.beginPath()
    ctx.roundRect(CX + s * 99 - 10, 114, 20, 26, 7)
    ctx.fill()
    ctx.stroke()
  }
  taperedArc(ctx, Math.PI * 0.24 + Math.sin(phase) * 0.06, Math.PI * 0.52, 104, 12, hexToRgba('#f97316', 0.85), yellow, 12)
}

export function drawAnimeCharsB(ctx, preset, phase, rng) {
  switch (preset.motif) {
    case 'killua_relampago': return drawKillua(ctx, preset, phase, rng)
    case 'jotaro_corrente': return drawJotaro(ctx, preset, phase)
    case 'shinobu_borboleta': return drawShinobu(ctx, preset, phase)
    case 'guts_marca': return drawGuts(ctx, preset, phase)
    case 'edward_alquimista': return drawEdward(ctx, preset, phase)
    default: return drawSaitama(ctx, preset, phase)
  }
}
