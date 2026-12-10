import {
  CX, CY, TAU, pt, hexToRgba, drawRing, star4, starFlare, glowOrb, fluffyCloud, taperedArc
} from './core.js'
import { drawRealFlames } from './flames.js'
import { drawLightning } from './energy.js'
import { drawKonohaHeadband } from './anime_symbols.js'
import { drawAnimeWearablesRework } from './anime_wearables_rework.js'

function drawSpikyCrown(ctx, spikes, fillStyle, strokeColor = '#09090b', shineColor = '') {
  ctx.save()
  ctx.fillStyle = fillStyle
  ctx.strokeStyle = strokeColor
  ctx.lineWidth = 2.6
  ctx.lineJoin = 'round'
  ctx.beginPath()
  spikes.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  if (shineColor) {
    ctx.fillStyle = shineColor
    for (let i = 1; i < spikes.length - 2; i += 2) {
      const [sx, sy] = spikes[i]
      ctx.beginPath()
      ctx.ellipse(sx, sy + 10, 5, 2.2, 0.3, 0, TAU)
      ctx.fill()
    }
  }
  ctx.restore()
}

function drawNarutoHair(ctx, preset, phase) {
  const [blonde, dark, orange] = preset.colors
  // Anel jaqueta clássica laranja e preta do Naruto com zíper prateado e espiral Uzumaki
  drawRing(ctx, 96, 12, dark, 0.96, 6)
  ctx.save()
  ctx.strokeStyle = orange
  ctx.lineWidth = 11
  ctx.beginPath()
  ctx.arc(CX, CY, 96, Math.PI * 0.15, Math.PI * 0.85)
  ctx.stroke()
  ctx.strokeStyle = '#e2e8f0'
  ctx.lineWidth = 2.8
  ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.arc(CX, CY, 101, Math.PI * 0.35, Math.PI * 0.65)
  ctx.stroke()
  ctx.restore()
  // Espiral vermelha do clã Uzumaki na base
  ctx.save()
  ctx.translate(CX, 215)
  ctx.fillStyle = '#f8fafc'
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(0, 0, 9.5, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = '#dc2626'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  for (let i = 0; i <= 24; i++) {
    const u = i / 24
    const a = u * Math.PI * 3.5
    const r = 0.6 + u * 6.5
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  ctx.stroke()
  ctx.restore()
  // Grande coroa de cabelo loiro espetado do Naruto + franjas acima da bandana
  const spikes = [
    [24, 62], [12, 34], [40, 32], [28, 6], [62, 20], [74, 1],
    [102, 16], [120, 0], [138, 16], [166, 1], [178, 20], [212, 6],
    [200, 32], [228, 34], [216, 62],
    [188, 48], [162, 42], [120, 38], [78, 42], [52, 48]
  ]
  const g = ctx.createLinearGradient(CX, 0, CX, 56)
  g.addColorStop(0, '#fef08a')
  g.addColorStop(0.6, blonde)
  g.addColorStop(1, '#eab308')
  drawSpikyCrown(ctx, spikes, g, '#713f12', '#fef9c3')
  drawKonohaHeadband(ctx, 44, dark, false, phase)
  // Franjas loiras espetadas descendo dos lados da placa de Konoha
  for (const s of [-1, 1]) {
    ctx.fillStyle = blonde
    ctx.strokeStyle = '#713f12'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(CX + s * 34, 24)
    ctx.lineTo(CX + s * 52, 46)
    ctx.lineTo(CX + s * 56, 26)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  // 3 risquinhos de bigode característicos nas laterais
  ctx.strokeStyle = '#92400e'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  for (const side of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath()
      ctx.moveTo(CX + side * 88, CY + 14 + k * 8)
      ctx.lineTo(CX + side * 114, CY + 11 + k * 10)
      ctx.stroke()
    }
  }
}

function drawGokuHair(ctx, preset, phase, rng, isSsj) {
  const [hair, edge, accent] = preset.colors
  if (isSsj) {
    drawRing(ctx, 96, 12, hexToRgba(hair, 0.8), 1, 16)
    drawLightning(ctx, { colors: [accent, '#ffffff', hair] }, phase, rng)
    // Grande cabelo espetado para cima em chamas douradas (estilo Super Saiyajin)
    const ssjSpikes = [
      [26, 62], [10, 30], [42, 30], [32, 3], [68, 22], [82, 0],
      [108, 18], [122, 0], [140, 18], [166, 0], [178, 22], [212, 4],
      [198, 32], [230, 32], [214, 62],
      [182, 46], [150, 38], [120, 34], [90, 38], [58, 46]
    ]
    const g = ctx.createLinearGradient(CX, 0, CX, 56)
    g.addColorStop(0, '#fef9c3')
    g.addColorStop(0.55, hair)
    g.addColorStop(1, edge)
    drawSpikyCrown(ctx, ssjSpikes, g, '#78350f', '#ffffff')
    return
  }
  // Cabelo clássico do Goku: enormes mechas assimétricas curvando para os lados + gola laranja sutil na base
  ctx.save()
  ctx.strokeStyle = accent
  ctx.lineWidth = 10
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(CX, CY, 96, Math.PI * 0.28, Math.PI * 0.72)
  ctx.stroke()
  ctx.strokeStyle = '#1d4ed8'
  ctx.lineWidth = 4.5
  ctx.beginPath()
  ctx.arc(CX, CY, 102, Math.PI * 0.34, Math.PI * 0.66)
  ctx.stroke()
  ctx.restore()
  const baseSpikes = [
    [26, 68], [3, 46], [36, 40], [6, 16], [54, 24], [42, 1],
    [88, 17], [108, 1], [134, 16], [164, 1], [176, 24], [218, 13],
    [196, 38], [235, 42], [212, 66],
    [182, 46], [150, 36], [120, 33], [90, 36], [58, 46]
  ]
  drawSpikyCrown(ctx, baseSpikes, hair, '#09090b', edge)
}

function drawChopperHat(ctx, preset, phase) {
  const [pink, white, antler] = preset.colors
  // Chifres de rena dos dois lados
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 46, 28)
    ctx.strokeStyle = '#451a03'
    ctx.lineWidth = 9
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(0, 12)
    ctx.lineTo(side * 24, -14)
    ctx.moveTo(side * 10, 0)
    ctx.lineTo(side * 28, 2)
    ctx.stroke()
    ctx.strokeStyle = antler
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(0, 12)
    ctx.lineTo(side * 24, -14)
    ctx.moveTo(side * 10, 0)
    ctx.lineTo(side * 28, 2)
    ctx.stroke()
    ctx.restore()
  }
  // Chapéu rosa fofo com grande X branco
  ctx.save()
  ctx.translate(CX, 28)
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.roundRect(-40, -24, 80, 38, 12)
  ctx.fill()
  ctx.fillStyle = pink
  ctx.beginPath()
  ctx.roundRect(-37, -21, 74, 33, 10)
  ctx.fill()
  // Aba larga
  ctx.fillStyle = '#db2777'
  ctx.beginPath()
  ctx.ellipse(0, 12, 54, 11, 0, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2.4
  ctx.stroke()
  // X branco frontal
  ctx.strokeStyle = white
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-9, -12)
  ctx.lineTo(9, 4)
  ctx.moveTo(9, -12)
  ctx.lineTo(-9, 4)
  ctx.stroke()
  ctx.restore()
  for (let i = 0; i < 6; i++) {
    const [sx, sy] = pt((i * TAU) / 6 + phase * 0.4, 107)
    star4(ctx, sx, sy, 6, phase + i, '#fde047', 0.92)
  }
}

function drawLawHat(ctx, preset, phase) {
  const [fur, spot, room] = preset.colors
  // Cúpula translúcida ROOM pulsando
  const pulse = 0.5 + 0.5 * Math.sin(phase * 2)
  drawRing(ctx, 97, 12, hexToRgba(room, 0.35 + pulse * 0.3), 1, 16)
  drawRing(ctx, 97, 4.5, room, 0.94, 12)
  taperedArc(ctx, phase, 2.2, 101, 10, hexToRgba(room, 0.72), room, 10)
  // Chapéu branco felpudo malhado com manchas pretas
  ctx.save()
  ctx.translate(CX, 26)
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.roundRect(-52, -18, 104, 34, 16)
  ctx.fill()
  ctx.fillStyle = fur
  ctx.beginPath()
  ctx.roundRect(-49, -15, 98, 28, 14)
  ctx.fill()
  ctx.fillStyle = spot
  for (const [sx, sy, rx, ry] of [[-28, -4, 7, 5], [-8, 3, 6, 4.5], [14, -5, 7.5, 5], [31, 2, 6, 4.5], [2, -10, 5, 3.5]]) {
    ctx.beginPath()
    ctx.ellipse(sx, sy, rx, ry, 0.25, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawAceHat(ctx, preset, phase, rng) {
  const [hat, beads, glow] = preset.colors
  drawRealFlames(ctx, { colors: [hat, beads, glow] }, phase, rng)
  ctx.save()
  ctx.translate(CX, 28)
  ctx.strokeStyle = '#451a03'
  ctx.lineWidth = 2.6
  ctx.fillStyle = hat
  ctx.beginPath()
  ctx.ellipse(0, 8, 76, 17, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 3, 38, Math.PI, 0)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Contas vermelhas ao redor da copa
  for (let x = -30; x <= 30; x += 10) {
    ctx.fillStyle = beads
    ctx.beginPath()
    ctx.arc(x, 2, 4.5, 0, TAU)
    ctx.fill()
  }
  // Dois broches icônicos do Ace (sorriso e bravo)
  for (const [bx, happy] of [[-12, true], [12, false]]) {
    ctx.fillStyle = '#38bdf8'
    ctx.beginPath()
    ctx.arc(bx, -11, 7.5, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(bx, happy ? -11 : -7, 3.6, happy ? 0.2 : Math.PI + 0.2, happy ? Math.PI - 0.2 : TAU - 0.2)
    ctx.stroke()
  }
  ctx.restore()
}

export function drawAnimeWearables(ctx, preset, phase, rng) {
  if (drawAnimeWearablesRework(ctx, preset, phase, rng)) return
  switch (preset.motif) {
    case 'naruto_cabelo': return drawNarutoHair(ctx, preset, phase)
    case 'goku_cabelo_ssj': return drawGokuHair(ctx, preset, phase, rng, true)
    case 'goku_cabelo_base': return drawGokuHair(ctx, preset, phase, rng, false)
    case 'luffy_gear5': {
      drawRing(ctx, 96, 10, '#f8fafc', 0.92, 12)
      const gearSpikes = [
        [38, 52], [22, 28], [54, 30], [58, 8], [88, 22], [116, 4],
        [140, 22], [174, 8], [182, 30], [214, 28], [198, 52],
        [172, 40], [142, 35], [118, 35], [88, 38], [62, 40]
      ]
      drawSpikyCrown(ctx, gearSpikes, '#f8fafc', '#94a3b8', '#fde047')
      for (const [cx, cy, sc] of [[24, 126, 1.25], [216, 126, 1.25], [52, 198, 1.15], [188, 198, 1.15]]) {
        fluffyCloud(ctx, cx, cy + Math.sin(phase + cx) * 2.5, sc, '#ffffff', '#e2e8f0', '#94a3b8')
      }
      starFlare(ctx, 186, 52, 13, phase, '#fde047', '#ffffff')
      return
    }
    case 'chopper_chapeu': return drawChopperHat(ctx, preset, phase)
    case 'law_chapeu': return drawLawHat(ctx, preset, phase)
    case 'ace_chapeu': return drawAceHat(ctx, preset, phase, rng)
    case 'gojo_venda': {
      const [hair, mask, sixEyes] = preset.colors
      drawRing(ctx, 96, 10, sixEyes, 0.9, 14)
      taperedArc(ctx, phase, 2.2, 101, 12, hexToRgba(sixEyes, 0.8), sixEyes, 12)
      const spikes = [
        [36, 52], [24, 24], [54, 26], [66, 6], [92, 18], [118, 3],
        [144, 18], [172, 6], [184, 26], [214, 24], [200, 52],
        [170, 38], [120, 34], [70, 38]
      ]
      drawSpikyCrown(ctx, spikes, hair, '#475569', '#ffffff')
      // Venda preta na testa
      ctx.strokeStyle = mask
      ctx.lineWidth = 18
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(CX, CY, 94, Math.PI * 1.18, Math.PI * 1.82)
      ctx.stroke()
      glowOrb(ctx, 84, 52, 8, '#ffffff', sixEyes, 0.9)
      glowOrb(ctx, 156, 52, 8, '#ffffff', sixEyes, 0.9)
      return
    }
    default: {
      // sukuna_marcas
      const [pink, mark, crimson] = preset.colors
      drawRing(ctx, 96, 11, '#09090b', 0.96, 6)
      taperedArc(ctx, phase, 2.2, 101, 14, hexToRgba(crimson, 0.88), crimson, 12)
      const spikes = [
        [40, 48], [28, 22], [58, 26], [76, 6], [100, 19], [120, 4],
        [142, 19], [164, 6], [182, 26], [210, 22], [198, 48],
        [170, 36], [120, 32], [70, 36]
      ]
      drawSpikyCrown(ctx, spikes, pink, '#500724', '#fbcfe8')
      // Marcas tribais negras nas laterais e testa
      ctx.strokeStyle = mark
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.arc(CX + side * 96, CY + 6, 10, 0, TAU)
        ctx.moveTo(CX + side * 86, CY - 10)
        ctx.lineTo(CX + side * 110, CY - 18)
        ctx.stroke()
      }
    }
  }
}
