import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, star4, starFlare
} from './core.js'
import { drawLightning } from './energy.js'
import { drawRealFlames } from './flames.js'
import { drawAuraHalo, drawPaintedMist, drawBeveledRing, RING_R } from './crest_core.js'

/** Desenha uma mecha curva individual em estilo anime (raiz larga, ponta afiada sem cortes). */
function drawAnimeLock(ctx, bx, by, w, tipX, tipY, curve, fill, stroke, highlight = '') {
  const dx = tipX - bx
  const dy = tipY - by
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const mx = (bx + tipX) * 0.5 + nx * curve
  const my = (by + tipY) * 0.5 + ny * curve

  ctx.save()
  ctx.fillStyle = fill
  ctx.strokeStyle = stroke
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(bx + nx * w, by + ny * w)
  ctx.quadraticCurveTo(mx + nx * (w * 0.45), my + ny * (w * 0.45), tipX, tipY)
  ctx.quadraticCurveTo(mx - nx * (w * 0.45), my - ny * (w * 0.45), bx - nx * w, by - ny * w)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  if (highlight) {
    ctx.strokeStyle = highlight
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(bx, by)
    ctx.quadraticCurveTo(mx, my, tipX - dx * 0.14, tipY - dy * 0.14)
    ctx.stroke()
  }
  ctx.restore()
}

function drawGokuSsjRework(ctx, preset, phase, rng) {
  const [hair, edge, accent] = preset.colors
  drawAuraHalo(ctx, { color: hair, innerR: 84, outerR: 124, alpha: 0.55 })
  drawRealFlames(ctx, { colors: [hair, edge, '#fef9c3'] }, phase, rng)
  drawLightning(ctx, { colors: [accent, '#ffffff', hair] }, phase, rng)

  const lockGrad = ctx.createLinearGradient(CX, 4, CX, 56)
  lockGrad.addColorStop(0, '#fef9c3')
  lockGrad.addColorStop(0.55, hair)
  lockGrad.addColorStop(1, edge)

  // Mechas traseiras maiores e mais abertas saindo do contorno superior do avatar
  const backLocks = [
    [48, 56, 13, 12, 34, -6],
    [192, 56, 13, 228, 34, 6],
    [68, 44, 14, 34, 14, -7],
    [172, 44, 14, 206, 14, 7],
    [94, 34, 15, 76, 6, -5],
    [146, 34, 15, 164, 6, 5],
    [120, 32, 16, 120, 4, 2]
  ]
  for (const [bx, by, w, tx, ty, cv] of backLocks) {
    drawAnimeLock(ctx, bx, by, w, tx, ty, cv, lockGrad, '#78350f', '#fef9c3')
  }
  // Mechas frontais menores sobrepostas para volume real de Super Saiyajin
  const frontLocks = [
    [56, 50, 9, 44, 28, -4],
    [184, 50, 9, 196, 28, 4],
    [88, 38, 10, 82, 14, -3],
    [152, 38, 10, 158, 14, 3],
    [120, 34, 11, 124, 12, 3]
  ]
  for (const [bx, by, w, tx, ty, cv] of frontLocks) {
    drawAnimeLock(ctx, bx, by, w, tx, ty, cv, '#fef08a', '#92400e')
  }
  starFlare(ctx, CX + 40, 16, 9.5, phase, '#ffffff', hair)
}

function drawGear5Nika(ctx, preset, phase, rng) {
  const [white, gold, cloudShade] = preset.colors
  drawAuraHalo(ctx, { color: gold, innerR: 86, outerR: 124, alpha: 0.48 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 9, light: '#ffffff', mid: '#e2e8f0', dark: '#64748b',
    glowColor: gold, glowAlpha: 0.4
  })

  // Hagoromo contínuo de nuvens brancas fofas abraçando os flancos e base
  for (const pass of [0, 1]) {
    for (let i = 0; i < 14; i++) {
      const a = Math.PI * 0.12 + (i / 13) * Math.PI * 0.76
      const bob = Math.sin(phase * 2 + i * 0.9) * 2.5
      const [cx, cy] = pt(a, 102 + (i % 2) * 4 + bob)
      const r = 13 + (i % 3) * 2.5
      if (pass === 0) {
        ctx.fillStyle = '#475569'
        ctx.beginPath(); ctx.arc(cx, cy, r + 1.8, 0, TAU); ctx.fill()
      } else {
        const cg = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, r)
        cg.addColorStop(0, white); cg.addColorStop(0.72, '#f1f5f9'); cg.addColorStop(1, cloudShade)
        ctx.fillStyle = cg
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill()
      }
    }
  }

  // Mechas brancas flamejantes onduladas do Gear 5 Nika no topo
  const nikaLocks = [
    [52, 54, 12, 20, 28, -7],
    [188, 54, 12, 220, 28, 7],
    [78, 40, 13, 56, 12, -6],
    [162, 40, 13, 184, 12, 6],
    [104, 34, 13, 94, 7, -4],
    [136, 34, 13, 146, 7, 4],
    [120, 32, 13, 120, 5, 3]
  ]
  for (const [bx, by, w, tx, ty, cv] of nikaLocks) {
    drawAnimeLock(ctx, bx, by, w, tx, ty, cv, '#ffffff', '#64748b', '#fde047')
  }
  drawLightning(ctx, { colors: ['#fef08a', '#ffffff', '#f59e0b'] }, phase, rng)
  starFlare(ctx, 188, 44, 12, phase, gold, '#ffffff')
}

function drawLawHatRework(ctx, preset, phase) {
  const [fur, spot, room] = preset.colors
  const pulse = 0.5 + 0.5 * Math.sin(phase * 2)
  drawAuraHalo(ctx, { color: room, innerR: 84, outerR: 124, alpha: 0.45 + pulse * 0.14 })

  // Cúpula ROOM azul translúcida + anel espacial com arcos giratórios
  drawBeveledRing(ctx, {
    r: RING_R, width: 9.5, light: '#bae6fd', mid: room, dark: '#0c4a6e',
    glowColor: room, glowAlpha: 0.58
  })
  taperedArc(ctx, phase, 2.2, 103, 11, hexToRgba('#e0f2fe', 0.85), room, 12)
  taperedArc(ctx, phase + Math.PI, 2.2, 103, 11, hexToRgba(room, 0.78), room, 10)

  // Kikoku (espada nodachi do Law) diagonal com guarda branca peluda e bainha escura
  ctx.save()
  ctx.translate(206, 150)
  ctx.rotate(0.42)
  ctx.fillStyle = '#09090b'
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.roundRect(-4.5, -36, 9, 76, 3)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1.6
  for (const cy of [-16, 6, 24]) {
    ctx.beginPath()
    ctx.moveTo(-2.5, cy - 2.5); ctx.lineTo(2.5, cy + 2.5)
    ctx.moveTo(2.5, cy - 2.5); ctx.lineTo(-2.5, cy + 2.5)
    ctx.stroke()
  }
  ctx.fillStyle = fur
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.ellipse(0, -34, 12, 7.5, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // Chapéu do Law: cúpula macia arredondada + aba felpuda larga na base
  ctx.save()
  ctx.translate(CX, 28)
  const hg = ctx.createRadialGradient(-8, -10, 4, 0, 0, 46)
  hg.addColorStop(0, '#ffffff')
  hg.addColorStop(0.7, fur)
  hg.addColorStop(1, '#cbd5e1')
  // Cúpula alta arredondada
  ctx.fillStyle = hg
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(0, 6, 39, Math.PI, TAU)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Aba peluda mais larga envolvendo a base do chapéu
  ctx.fillStyle = '#f8fafc'
  ctx.beginPath()
  ctx.ellipse(0, 7, 50, 10, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  // Manchas pretas irregulares de leopardo-das-neves
  ctx.fillStyle = spot
  for (const [sx, sy, rx, ry, rot] of [
    [-26, -6, 6.5, 4.5, -0.3], [-6, -18, 6.2, 4, 0.15], [18, -12, 6.8, 4.6, 0.3],
    [34, 6, 5.8, 3.8, 0.1], [-34, 6, 6, 3.8, -0.1], [2, 6, 6.4, 3.8, 0], [16, -1, 5, 3.5, -0.2]
  ]) {
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, rot, 0, TAU); ctx.fill()
  }
  ctx.restore()

  // Medalhão dos Piratas Heart na base
  ctx.save()
  ctx.translate(CX, 217)
  ctx.fillStyle = '#facc15'
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#09090b'
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.fill()
  ctx.restore()
}

function drawGojoBlindfold(ctx, preset, phase) {
  const [hair, mask, sixEyes] = preset.colors
  drawAuraHalo(ctx, { color: sixEyes, innerR: 84, outerR: 124, alpha: 0.48 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 9.5, light: '#e0f2fe', mid: sixEyes, dark: '#1e3a8a',
    glowColor: sixEyes, glowAlpha: 0.55
  })
  taperedArc(ctx, phase, 2.2, 102, 10, hexToRgba(sixEyes, 0.85), sixEyes, 12)
  taperedArc(ctx, phase + Math.PI, 2.2, 102, 10, hexToRgba('#a855f7', 0.7), '#a855f7', 10)

  // Venda preta ajustada com pontas esvoaçantes
  const wave = Math.sin(phase * 2) * 3.5
  for (const side of [-1, 1]) {
    ctx.fillStyle = mask
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(CX + side * 66, 36)
    ctx.quadraticCurveTo(CX + side * 98, 46 + wave * side, CX + side * 110, 68 + wave)
    ctx.quadraticCurveTo(CX + side * 92, 62, CX + side * 62, 48)
    ctx.closePath(); ctx.fill(); ctx.stroke()
  }
  ctx.save()
  ctx.strokeStyle = mask
  ctx.lineWidth = 15
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(CX, CY, 94, Math.PI * 1.24, Math.PI * 1.76); ctx.stroke()
  ctx.restore()

  // Mechas brancas esculpidas do Gojo saindo acima da venda
  const gojoLocks = [
    [54, 44, 10, 26, 22, -5],
    [186, 44, 10, 214, 22, 5],
    [80, 34, 11, 66, 9, -4],
    [160, 34, 11, 174, 9, 4],
    [104, 30, 11, 98, 6, -3],
    [136, 30, 11, 144, 6, 3],
    [120, 29, 10, 122, 7, 2]
  ]
  for (const [bx, by, w, tx, ty, cv] of gojoLocks) {
    drawAnimeLock(ctx, bx, by, w, tx, ty, cv, hair, '#475569', '#ffffff')
  }

  starFlare(ctx, 22, 120, 12, phase * 0.5, sixEyes, '#ffffff')
  starFlare(ctx, 218, 120, 12, -phase * 0.5, sixEyes, '#ffffff')
  glowOrb(ctx, CX, 217, 13, '#ffffff', '#a855f7', 0.9)
  star4(ctx, CX, 217, 9, phase, '#ffffff', 0.95)
}

function drawSukunaRework(ctx, preset, phase) {
  const [pink, mark, crimson] = preset.colors
  drawAuraHalo(ctx, { color: crimson, innerR: 84, outerR: 124, alpha: 0.52 })
  drawPaintedMist(ctx, phase, { primary: crimson, secondary: '#18181b', count: 6, baseR: 98, spread: 16, alpha: 0.5 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 11, light: '#71717a', mid: '#18181b', dark: '#09090b',
    glowColor: crimson, glowAlpha: 0.55
  })

  // Mechas rosadas pontiagudas do Sukuna curvando para cima e para trás
  const sukunaLocks = [
    [56, 46, 10, 30, 24, -5],
    [184, 46, 10, 210, 24, 5],
    [82, 34, 11, 68, 10, -4],
    [158, 34, 11, 172, 10, 4],
    [106, 30, 11, 102, 7, -3],
    [134, 30, 11, 138, 7, 3],
    [120, 28, 10, 120, 6, 2]
  ]
  for (const [bx, by, w, tx, ty, cv] of sukunaLocks) {
    drawAnimeLock(ctx, bx, by, w, tx, ty, cv, pink, '#500724', '#fbcfe8')
  }

  // Marcas tribais + olhos demoníacos nas laterais
  for (const side of [-1, 1]) {
    const cx = CX + side * 98
    ctx.fillStyle = mark
    ctx.strokeStyle = crimson
    ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.arc(cx, CY + 24, 8, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.strokeStyle = mark
    ctx.lineWidth = 3.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx - side * 4, CY + 42); ctx.lineTo(cx + side * 8, CY + 54)
    ctx.moveTo(cx - side * 4, CY + 6); ctx.lineTo(cx + side * 8, CY - 4)
    ctx.stroke()

    ctx.save()
    ctx.translate(CX + side * 96, 86)
    ctx.rotate(side * -0.35)
    ctx.fillStyle = '#09090b'
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 4.5, 0, 0, TAU); ctx.fill()
    ctx.fillStyle = crimson
    ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 2.8, 0, 0, TAU); ctx.fill()
    ctx.restore()
  }

  const slashPulse = 0.55 + 0.45 * Math.sin(phase * 2)
  for (const [x1, y1, x2, y2] of [[24, 178, 56, 210], [184, 210, 216, 178], [26, 62, 54, 36]]) {
    ctx.save()
    ctx.strokeStyle = crimson
    ctx.shadowColor = crimson; ctx.shadowBlur = 10; ctx.globalAlpha = slashPulse
    ctx.lineWidth = 4; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(x1 + 2, y1 + 2); ctx.lineTo(x2 - 2, y2 - 2); ctx.stroke()
    ctx.restore()
  }
  taperedArc(ctx, Math.PI * 0.2 + Math.sin(phase) * 0.08, Math.PI * 0.6, 103, 12, hexToRgba(crimson, 0.88), crimson, 12)
}

export function drawAnimeWearablesRework(ctx, preset, phase, rng) {
  switch (preset.motif) {
    case 'goku_cabelo_ssj':
      drawGokuSsjRework(ctx, preset, phase, rng)
      return true
    case 'luffy_gear5':
      drawGear5Nika(ctx, preset, phase, rng)
      return true
    case 'law_chapeu':
      drawLawHatRework(ctx, preset, phase)
      return true
    case 'gojo_venda':
      drawGojoBlindfold(ctx, preset, phase)
      return true
    case 'sukuna_marcas':
      drawSukunaRework(ctx, preset, phase)
      return true
    default:
      return false
  }
}
