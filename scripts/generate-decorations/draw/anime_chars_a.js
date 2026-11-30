import {
  CX, CY, TAU, pt, hexToRgba, drawRing, taperedArc, glowOrb, star4, drawFlower
} from './core.js'
import { drawLightning } from './energy.js'

function drawSanji(ctx, preset, phase) {
  const [black, gold, blue] = preset.colors
  // Anel terno preto com borda fina azul e botões dourados duplos
  drawRing(ctx, 96, 13, black, 0.98, 4)
  ctx.strokeStyle = blue
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.arc(CX, CY, 91, Math.PI * 1.15, Math.PI * 1.85)
  ctx.stroke()
  for (const side of [-1, 1]) {
    for (const dy of [-10, 10]) {
      ctx.fillStyle = gold
      ctx.strokeStyle = '#78350f'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(CX + side * 98, CY + dy, 4.2, 0, TAU)
      ctx.fill()
      ctx.stroke()
    }
  }
  // Sobrancelha encaracolada loira no topo esquerdo + fumaça do cigarro à direita
  ctx.save()
  ctx.translate(64, 38)
  ctx.strokeStyle = gold
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-12, 3)
  ctx.quadraticCurveTo(0, -5, 10, 1)
  ctx.arc(10, 4, 3.2, -Math.PI / 2, Math.PI * 1.2)
  ctx.stroke()
  ctx.restore()
  for (let i = 0; i < 4; i++) {
    const sy = 96 - i * 11 - ((phase * 10) % 10)
    const sx = 216 + Math.sin(phase * 2 + i) * 4
    glowOrb(ctx, sx, sy, 8 - i * 1.1, 'rgba(241,245,249,0.75)', '#94a3b8', 0.65)
  }
  // Chama Diable Jambe laranja-dourada varrendo a base
  taperedArc(ctx, Math.PI * 0.14 + Math.sin(phase) * 0.08, Math.PI * 0.72, 102, 16, '#f97316', '#fde047', 14)
  taperedArc(ctx, Math.PI * 0.22 + Math.sin(phase) * 0.08, Math.PI * 0.56, 105, 8, '#fef08a', '#ffffff', 8)
}

function drawRubyEarring(ctx, x, y, sway, gold, ruby) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(sway)
  ctx.strokeStyle = gold
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(0, -18, 4.5, 0, TAU)
  ctx.stroke()
  // Moldura dourada em gota + gema rubi brilhante
  ctx.fillStyle = gold
  ctx.strokeStyle = '#78350f'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(0, -14)
  ctx.quadraticCurveTo(13, 2, 0, 18)
  ctx.quadraticCurveTo(-13, 2, 0, -14)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = ruby
  ctx.beginPath()
  ctx.moveTo(0, -9)
  ctx.quadraticCurveTo(9, 2, 0, 13)
  ctx.quadraticCurveTo(-9, 2, 0, -9)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.68)'
  ctx.beginPath()
  ctx.ellipse(-2.5, -1, 2, 4.5, 0.25, 0, TAU)
  ctx.fill()
  ctx.restore()
}

function drawFrieren(ctx, preset, phase) {
  const [ivory, gold, blue] = preset.colors
  // Anel manto branco da Frieren com friso duplo dourado e fechos azuis
  drawRing(ctx, 96, 14, '#1e293b', 0.96, 2)
  drawRing(ctx, 96, 10.5, ivory, 0.98, 4)
  drawRing(ctx, 91, 2.2, gold, 0.96, 4)
  drawRing(ctx, 101, 2.2, gold, 0.96, 4)
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#1e3a8a'
    ctx.strokeStyle = gold
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(CX + s * 62, 46, 5.5, 0, TAU)
    ctx.fill()
    ctx.stroke()
  }
  const sway = Math.sin(phase) * 0.1
  drawRubyEarring(ctx, 22, 132, sway, gold, '#dc2626')
  drawRubyEarring(ctx, 218, 132, -sway, gold, '#dc2626')
  // Cajado lunar dourado no topo direito + flores azuis mágicas embaixo
  ctx.save()
  ctx.translate(182, 44)
  ctx.rotate(0.55)
  ctx.strokeStyle = gold
  ctx.lineWidth = 5.5
  ctx.beginPath()
  ctx.arc(0, 0, 16, Math.PI * 0.15, Math.PI * 1.45)
  ctx.stroke()
  glowOrb(ctx, 2, 1, 7.5, '#fca5a5', '#dc2626', 0.96)
  ctx.restore()
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.24 + (i / 3) * Math.PI * 0.52
    const [fx, fy] = pt(a, 103 + Math.sin(phase * 2 + i) * 2.5)
    drawFlower(ctx, fx, fy, 8.5, 5, blue, '#fde047', phase * 0.3 + i)
  }
}

function drawRengoku(ctx, preset, phase) {
  const [white, scarlet, gold] = preset.colors
  // Haori branco com chamas vermelhas e douradas pintadas na metade inferior
  drawRing(ctx, 96, 13, '#18181b', 0.96, 2)
  drawRing(ctx, 96, 10, white, 0.98, 4)
  taperedArc(ctx, Math.PI * 0.12, Math.PI * 0.76, 98, 17, scarlet, gold, 12)
  taperedArc(ctx, Math.PI * 0.2 + Math.sin(phase) * 0.06, Math.PI * 0.6, 103, 9, gold, '#fef08a', 10)
  // Tsuba flamejante dourada com núcleo rubi coroando o topo
  ctx.save()
  ctx.translate(CX, 24)
  ctx.fillStyle = gold
  ctx.strokeStyle = '#78350f'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(0, -18)
  ctx.quadraticCurveTo(18, -14, 15, 4)
  ctx.quadraticCurveTo(10, 16, 0, 18)
  ctx.quadraticCurveTo(-10, 16, -15, 4)
  ctx.quadraticCurveTo(-18, -14, 0, -18)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = scarlet
  ctx.beginPath()
  ctx.ellipse(0, 0, 7.5, 9.5, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#09090b'
  ctx.fillRect(-1.8, -5.5, 3.6, 11)
  ctx.restore()
}

function drawKakashi(ctx, preset, phase, rng) {
  const [olive, navy, chidori] = preset.colors
  // Colete Jonin verde-oliva com bolsos costurados e emblema espiral vermelho
  drawRing(ctx, 96, 13, '#09090b', 0.96, 2)
  drawRing(ctx, 96, 10, olive, 0.98, 4)
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#15803d'
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.roundRect(CX + s * 96 - 6, 112, 12, 20, 2)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#dc2626'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.arc(CX + s * 96, 122, 3.2, 0, Math.PI * 1.65)
    ctx.stroke()
  }
  // Cabelo prateado + Sharingan à direita + relâmpago Chidori embaixo
  ctx.fillStyle = '#e2e8f0'
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(74, 34)
  ctx.lineTo(86, 10)
  ctx.lineTo(106, 26)
  ctx.lineTo(126, 6)
  ctx.lineTo(142, 26)
  ctx.lineTo(164, 14)
  ctx.lineTo(156, 36)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = navy
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.arc(CX, CY, 96, Math.PI * 1.2, Math.PI * 1.68)
  ctx.stroke()
  glowOrb(ctx, 174, 42, 10, '#ef4444', '#991b1b', 0.96)
  drawLightning(ctx, { colors: [chidori, '#ffffff', '#0284c7'] }, phase, rng)
}

function drawLevi(ctx, preset, phase) {
  const [forest, steel, leather] = preset.colors
  // Manto verde da Tropa + correias marrons cruzadas com fivelas metálicas
  drawRing(ctx, 96, 13, '#09090b', 0.96, 2)
  drawRing(ctx, 96, 10.5, forest, 0.98, 4)
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.strokeStyle = leather
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(CX, CY, 96, s === -1 ? Math.PI * 0.78 : -Math.PI * 0.08, s === -1 ? Math.PI * 1.08 : Math.PI * 0.22)
    ctx.stroke()
    ctx.restore()
    // Lâminas prateadas segmentadas do DMT nos flancos
    ctx.save()
    ctx.translate(CX + s * 102, 132)
    ctx.rotate(s * 0.2)
    ctx.fillStyle = steel
    ctx.strokeStyle = '#1e293b'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.roundRect(-3.5, -24, 7, 46, 1)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  // Brasão Asas da Liberdade (asa branca + azul) no topo
  ctx.save()
  ctx.translate(CX, 24)
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#f8fafc'
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(0, 6)
    ctx.quadraticCurveTo(s * 26, -20, s * 32, -8)
    ctx.lineTo(s * 14, 10)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#2563eb'
    ctx.beginPath()
    ctx.moveTo(0, 9)
    ctx.quadraticCurveTo(s * 18, -8, s * 22, 0)
    ctx.lineTo(s * 8, 12)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
  taperedArc(ctx, Math.PI * 0.22 + Math.sin(phase) * 0.08, Math.PI * 0.56, 104, 10, hexToRgba(steel, 0.8), '#ffffff', 10)
}

function drawChainsaw(ctx, preset, phase) {
  const [orange, steel, red] = preset.colors
  drawRing(ctx, 96, 12, '#09090b', 0.98, 2)
  drawRing(ctx, 96, 7, '#334155', 0.98, 4)
  // 20 dentes metálicos de motosserra girando continuamente
  for (let i = 0; i < 20; i++) {
    const a = (i * TAU) / 20 + phase * 0.5
    const [tx, ty] = pt(a, 102)
    ctx.save()
    ctx.translate(tx, ty)
    ctx.rotate(a + Math.PI / 2)
    ctx.fillStyle = steel
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(-4, 4)
    ctx.lineTo(-1, -10)
    ctx.lineTo(6, -6)
    ctx.lineTo(4, 4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  // Cordinha amarela e argola do Denji pendurada à direita
  const bob = Math.sin(phase * 2) * 3
  ctx.strokeStyle = '#facc15'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(212, 118)
  ctx.lineTo(220, 146 + bob)
  ctx.stroke()
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(220, 154 + bob, 7.5, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = '#facc15'
  ctx.lineWidth = 2.6
  ctx.stroke()
  // Lâmina laranja do Pochita no topo + faíscas
  ctx.fillStyle = orange
  ctx.strokeStyle = '#7c2d12'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(CX - 8, 24)
  ctx.lineTo(CX, 4)
  ctx.lineTo(CX + 8, 24)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  star4(ctx, 42, 186, 8, phase, red, 0.95)
}

export function drawAnimeCharsA(ctx, preset, phase, rng) {
  switch (preset.motif) {
    case 'sanji_diable': return drawSanji(ctx, preset, phase)
    case 'frieren_cajado': return drawFrieren(ctx, preset, phase)
    case 'rengoku_chamas': return drawRengoku(ctx, preset, phase)
    case 'kakashi_anbu': return drawKakashi(ctx, preset, phase, rng)
    case 'levi_tropa': return drawLevi(ctx, preset, phase)
    default: return drawChainsaw(ctx, preset, phase)
  }
}
