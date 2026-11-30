import {
  CX, CY, TAU, pt, hexToRgba, drawRing, taperedArc, star4, star5, drawButterfly
} from './core.js'
import { drawLightning } from './energy.js'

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
  // Placas segmentadas da Armadura Berserker
  drawRing(ctx, 96, 14, '#09090b', 0.98, 2)
  drawRing(ctx, 96, 10.5, iron, 0.98, 4)
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    const [x1, y1] = pt(a, 90)
    const [x2, y2] = pt(a, 102)
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  // Marca do Sacrifício brilhante no topo + cabo enfaixado da Dragonslayer à direita
  ctx.save()
  ctx.translate(CX, 24)
  ctx.strokeStyle = crimson
  ctx.shadowColor = crimson
  ctx.shadowBlur = 10
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, -15)
  ctx.lineTo(0, 15)
  ctx.moveTo(-9, -6)
  ctx.lineTo(9, 4)
  ctx.moveTo(9, -6)
  ctx.lineTo(-9, 4)
  ctx.moveTo(-7, 6)
  ctx.lineTo(0, 15)
  ctx.lineTo(7, 6)
  ctx.stroke()
  ctx.restore()
  ctx.fillStyle = steel
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(212, 74, 12, 82, 2)
  ctx.fill()
  ctx.stroke()
  taperedArc(ctx, Math.PI * 0.25 + Math.sin(phase) * 0.06, Math.PI * 0.5, 104, 12, hexToRgba(crimson, 0.8), crimson, 12)
}

function drawEdward(ctx, preset, phase) {
  const [crimson, silver, gold] = preset.colors
  // Metade esquerda: casaco vermelho; metade direita: placas metálicas do Automail
  ctx.save()
  ctx.lineWidth = 13
  ctx.strokeStyle = crimson
  ctx.beginPath()
  ctx.arc(CX, CY, 96, Math.PI * 0.5, Math.PI * 1.5)
  ctx.stroke()
  ctx.strokeStyle = silver
  ctx.beginPath()
  ctx.arc(CX, CY, 96, -Math.PI * 0.5, Math.PI * 0.5)
  ctx.stroke()
  ctx.restore()
  // Relógio de bolso de Alquimista Federal à esquerda + cruz Flamel no topo
  const sway = Math.sin(phase) * 0.1
  ctx.save()
  ctx.translate(22, 136)
  ctx.rotate(sway)
  ctx.strokeStyle = '#cbd5e1'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, -24)
  ctx.lineTo(0, -11)
  ctx.stroke()
  ctx.fillStyle = silver
  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0, TAU)
  ctx.fill()
  ctx.stroke()
  star5(ctx, 0, 0, 6.5, 0, '#1e293b')
  ctx.restore()
  ctx.save()
  ctx.translate(CX, 22)
  ctx.strokeStyle = gold
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.moveTo(0, -14)
  ctx.lineTo(0, 12)
  ctx.moveTo(-10, -5)
  ctx.lineTo(10, -5)
  ctx.stroke()
  ctx.restore()
  taperedArc(ctx, Math.PI * 0.2 + phase * 0.4, Math.PI * 0.6, 103, 9, hexToRgba('#38bdf8', 0.85), '#38bdf8', 12)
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
