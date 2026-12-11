import {
  CX, CY, TAU, pt, hexToRgba, drawRose, taperedArc, glowOrb, star4
} from './core.js'
import {
  drawSoftRing, drawCuteFlower, drawSatinBow, drawPearl, drawSparkleOrbit
} from './sweet_helpers.js'

function drawTianaTiara(ctx, cx, cy, gold, phase) {
  ctx.save()
  ctx.translate(cx, cy + Math.sin(phase) * 1.1)
  ctx.strokeStyle = '#451a03'
  ctx.lineWidth = 1.5
  ctx.lineJoin = 'round'

  const g = ctx.createLinearGradient(-44, -22, 44, 10)
  g.addColorStop(0, '#92400e')
  g.addColorStop(0.35, '#fef08a')
  g.addColorStop(0.65, gold)
  g.addColorStop(1, '#92400e')
  ctx.fillStyle = g

  // Pétalas de lótus em estilo Art Nouveau da tiara da Tiana
  ctx.beginPath()
  ctx.moveTo(-42, 8)
  ctx.quadraticCurveTo(-30, -8, -21, 1)
  ctx.quadraticCurveTo(-14, -18, -7, -6)
  ctx.bezierCurveTo(-5, -26, 5, -26, 7, -6)
  ctx.quadraticCurveTo(14, -18, 21, 1)
  ctx.quadraticCurveTo(30, -8, 42, 8)
  ctx.quadraticCurveTo(0, 1, -42, 8)
  ctx.closePath()
  ctx.fill(); ctx.stroke()

  // Folhagens laterais curvas + pérolas nos ápices + gemas esmeralda lapidadas
  ctx.fillStyle = '#4ade80'
  ctx.beginPath()
  ctx.moveTo(0, -18); ctx.lineTo(-4.5, -10); ctx.lineTo(0, -3); ctx.lineTo(4.5, -10); ctx.closePath()
  ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath(); ctx.arc(-1.2, -12.5, 1.3, 0, TAU); ctx.fill()

  for (const [gx, gy, gr, isPearl] of [[-17, -6, 2.7, false], [17, -6, 2.7, false], [0, -23, 2.4, true], [-14, -12, 2.0, true], [14, -12, 2.0, true]]) {
    ctx.fillStyle = isPearl ? '#fffbeb' : '#22c55e'
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TAU); ctx.fill(); ctx.stroke()
  }
  ctx.restore()
}

function drawCuteFrog(ctx, x, y, scale, rot, withCrown, gold) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(scale, scale)

  // Folha de vitória-régia embaixo do sapinho
  ctx.fillStyle = '#16a34a'
  ctx.strokeStyle = '#052e16'
  ctx.lineWidth = 1.7
  ctx.beginPath(); ctx.ellipse(0, 4, 24, 7.6, 0, 0, TAU); ctx.fill(); ctx.stroke()

  // Corpinho e patinhas fofas
  ctx.fillStyle = '#4ade80'
  ctx.beginPath(); ctx.ellipse(0, -3, 13.5, 9.5, 0, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#dcfce7'
  ctx.beginPath(); ctx.ellipse(0, 0.5, 8.2, 4.6, 0, 0, TAU); ctx.fill()

  for (const side of [-1, 1]) {
    ctx.fillStyle = '#4ade80'; ctx.strokeStyle = '#052e16'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.arc(side * 7.2, -11, 5.2, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath(); ctx.arc(side * 7.2, -11, 3.5, 0, TAU); ctx.fill()
    ctx.fillStyle = '#09090b'
    ctx.beginPath(); ctx.arc(side * 7.2, -11, 2.0, 0, TAU); ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath(); ctx.arc(side * 7.2 - 0.8, -11.9, 0.8, 0, TAU); ctx.fill()

    ctx.fillStyle = '#fda4af'
    ctx.beginPath(); ctx.ellipse(side * 8.8, -4.2, 2.4, 1.3, 0, 0, TAU); ctx.fill()
  }

  ctx.strokeStyle = '#052e16'; ctx.lineWidth = 1.4; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(0, -5.2, 4.8, 0.25, Math.PI - 0.25); ctx.stroke()

  if (withCrown) {
    ctx.fillStyle = gold; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(-4.5, -13); ctx.lineTo(-4.5, -18.5); ctx.lineTo(-1.5, -15.5)
    ctx.lineTo(0, -19.8); ctx.lineTo(1.5, -15.5); ctx.lineTo(4.5, -18.5)
    ctx.lineTo(4.5, -13); ctx.closePath()
    ctx.fill(); ctx.stroke()
  }
  ctx.restore()
}

function drawTiana(ctx, preset, phase) {
  const [emerald, gold, cream] = preset.colors
  drawSoftRing(ctx, { outerCol: emerald, midCol: '#15803d', innerCol: gold, strokeCol: '#052e16', radius: 95, width: 12, glowCol: emerald, glowBlur: 15 })
  taperedArc(ctx, phase, Math.PI * 0.72, 103, 6.5, hexToRgba('#fde047', 0.75), gold, 10)
  taperedArc(ctx, phase + Math.PI, Math.PI * 0.72, 103, 6.5, hexToRgba('#86efac', 0.78), emerald, 10)

  // Pétalas delicadas do vestido de lírio nas laterais superiores
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 95, 86)
    ctx.rotate(side * 0.35)
    ctx.fillStyle = '#bbf7d0'; ctx.strokeStyle = '#166534'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.ellipse(side * 4, -8, 11, 5.2, side * 0.5, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.fillStyle = cream
    ctx.beginPath(); ctx.ellipse(side * 2, 3, 9.5, 4.6, side * 0.3, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.restore()
    drawPearl(ctx, CX + side * 68, 38, 3.6, '#bbf7d0')
  }

  // Coroa Art Nouveau detalhada no topo + 3 sapinhos (príncipe no centro + 2 laterais)
  drawTianaTiara(ctx, CX, 25, gold, phase)
  drawCuteFrog(ctx, CX - 80, 166 + Math.sin(phase * 2) * 1.5, 0.78, -0.24, false, gold)
  drawCuteFrog(ctx, CX + 80, 166 - Math.sin(phase * 2) * 1.5, 0.78, 0.24, false, gold)
  drawCuteFrog(ctx, CX, 215, 0.98, 0, true, gold)

  drawCuteFlower(ctx, CX - 48, 204, 8.2, cream, gold, -0.2, '#052e16')
  drawCuteFlower(ctx, CX + 48, 204, 8.2, cream, gold, 0.2, '#052e16')

  // Vaga-lumes dourados piscando suavemente ao redor
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + phase * 0.45
    const r = 109 + Math.sin(phase * 2 + i * 2) * 4
    const [fx, fy] = pt(a, r)
    const glow = 0.5 + 0.5 * Math.sin(phase * 3 + i * 1.7)
    glowOrb(ctx, fx, fy, 5 + glow * 3, '#ffffff', '#fde047', 0.92)
  }
}

function drawRapunzel(ctx, preset, phase) {
  const [gold, lilac, pink] = preset.colors
  drawSoftRing(ctx, { outerCol: lilac, midCol: '#9333ea', innerCol: '#f5d0fe', strokeCol: '#3b0764', radius: 96, width: 12, glowCol: lilac, glowBlur: 14 })

  // Trança dourada trançada contornando o anel
  const segments = 28
  for (let i = 0; i < segments; i++) {
    const a = (i * TAU) / segments
    const [bx, by] = pt(a, 96 + (i % 2 === 0 ? -1.4 : 1.4))
    ctx.fillStyle = i % 2 === 0 ? gold : '#eab308'
    ctx.strokeStyle = '#713f12'
    ctx.lineWidth = 1.25
    ctx.beginPath()
    ctx.arc(bx, by, 5.2, 0, TAU)
    ctx.fill(); ctx.stroke()
  }

  // Solzinho dourado real no topo + flores trançadas ao redor
  ctx.save()
  ctx.translate(CX, 22)
  ctx.fillStyle = '#fde047'
  ctx.strokeStyle = '#854d0e'
  ctx.lineWidth = 1.4
  for (let i = 0; i < 8; i++) {
    ctx.save()
    ctx.rotate((i * TAU) / 8 + phase * 0.25)
    ctx.beginPath()
    ctx.moveTo(-2.8, -7); ctx.lineTo(0, -14); ctx.lineTo(2.8, -7); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.restore()
  }
  ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.restore()

  for (let i = 0; i < 6; i++) {
    const a = 0.55 + (i * (TAU - 1.1)) / 5
    const [fx, fy] = pt(a, 96)
    drawCuteFlower(ctx, fx, fy, 6.2, i % 2 === 0 ? pink : '#e9d5ff', '#fde047', a)
  }

  // Lanternas flutuantes brilhantes em arco suave nas laterais
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const lx = CX + side * (108 - j * 5)
      const ly = 154 - j * 64 - ((phase * 6 + j * 12) % 16)
      ctx.save()
      ctx.translate(lx, ly)
      ctx.shadowColor = '#f59e0b'
      ctx.shadowBlur = 12
      const lg = ctx.createRadialGradient(0, 1, 1, 0, 0, 9)
      lg.addColorStop(0, '#fef9c3')
      lg.addColorStop(0.65, '#fbbf24')
      lg.addColorStop(1, '#ea580c')
      ctx.fillStyle = lg
      ctx.strokeStyle = '#7c2d12'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(-5.5, 5.5)
      ctx.lineTo(-6.2, -2)
      ctx.quadraticCurveTo(0, -9, 6.2, -2)
      ctx.lineTo(5.5, 5.5)
      ctx.closePath()
      ctx.fill(); ctx.stroke()
      ctx.restore()
    }
  }
}

function drawSnowWhite(ctx, preset, phase) {
  const [red, blue, gold] = preset.colors
  drawSoftRing(ctx, { outerCol: blue, midCol: '#1d4ed8', innerCol: gold, strokeCol: '#172554', radius: 96, width: 12, glowCol: '#60a5fa', glowBlur: 12 })

  // Laço vermelho de cetim no topo
  drawSatinBow(ctx, CX, 24, 1.05, Math.sin(phase) * 0.04, red, '#fca5a5', '#991b1b', phase, true)

  // Maçã vermelha reluzente encantada na base
  ctx.save()
  ctx.translate(CX, 214)
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = 1.7
  const g = ctx.createRadialGradient(-4, -3, 1.5, 0, 2, 14)
  g.addColorStop(0, '#fca5a5')
  g.addColorStop(0.35, red)
  g.addColorStop(1, '#7f1d1d')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(0, -8)
  ctx.bezierCurveTo(-13, -12, -15, 7, -4, 11)
  ctx.quadraticCurveTo(0, 12, 0, 9.5)
  ctx.quadraticCurveTo(0, 12, 4, 11)
  ctx.bezierCurveTo(15, 7, 13, -12, 0, -8)
  ctx.fill(); ctx.stroke()

  ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.2
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(1, -13, 3, -15); ctx.stroke()
  ctx.fillStyle = '#22c55e'; ctx.strokeStyle = '#18181b'; ctx.lineWidth = 1.3
  ctx.beginPath(); ctx.ellipse(6, -12, 5.2, 2.6, -0.4, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  ctx.beginPath(); ctx.ellipse(-4.5, -2.5, 2.2, 3.8, -0.3, 0, TAU); ctx.fill()
  ctx.restore()

  drawCuteFlower(ctx, CX - 66, 198, 7.5, '#ffffff', gold, phase * 0.3)
  drawCuteFlower(ctx, CX + 66, 198, 7.5, '#ffffff', gold, -phase * 0.3)
  drawSparkleOrbit(ctx, 6, 109, phase, gold, 5.5)
}

function drawScallopShell(ctx, x, y, rot, scale, lilac) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(scale, scale)
  ctx.fillStyle = lilac; ctx.strokeStyle = '#581c87'; ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(0, 10)
  ctx.bezierCurveTo(-17, 5, -16, -11, 0, -12)
  ctx.bezierCurveTo(16, -11, 17, 5, 0, 10)
  ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.strokeStyle = hexToRgba('#ffffff', 0.5); ctx.lineWidth = 1
  for (const sx of [-6, 0, 6]) {
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(sx, -9); ctx.stroke()
  }
  ctx.restore()
}

function drawAriel(ctx, preset, phase) {
  const [teal, lilac, coral] = preset.colors
  drawSoftRing(ctx, { outerCol: teal, midCol: '#0d9488', innerCol: '#ccfbf1', strokeCol: '#115e59', radius: 95, width: 12.5, glowCol: teal, glowBlur: 15 })
  taperedArc(ctx, phase, Math.PI * 0.68, 102, 6, hexToRgba('#99f6e4', 0.78), teal, 8)
  taperedArc(ctx, phase + Math.PI, Math.PI * 0.68, 102, 6, hexToRgba(lilac, 0.72), lilac, 8)

  // Padrão iridescente de escamas de sereia ao redor do anel
  ctx.save()
  ctx.strokeStyle = 'rgba(204, 251, 241, 0.65)'
  ctx.lineWidth = 1.3
  for (let i = 0; i < 20; i++) {
    const a = (i * TAU) / 20
    const [sx, sy] = pt(a, 95)
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(a + Math.PI * 0.5)
    ctx.beginPath(); ctx.arc(0, 1.5, 5.2, Math.PI, TAU); ctx.stroke()
    ctx.restore()
  }
  ctx.restore()

  // Tridente dourado de Atlântica no topo + flores coral-ruivas e anêmonas lilases
  ctx.save()
  ctx.translate(CX, 22 + Math.sin(phase) * 1.1)
  ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.4; ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(0, -18); ctx.lineTo(3.6, -9); ctx.lineTo(1.6, -9); ctx.lineTo(1.6, 8)
  ctx.lineTo(-1.6, 8); ctx.lineTo(-1.6, -9); ctx.lineTo(-3.6, -9); ctx.closePath()
  ctx.fill(); ctx.stroke()
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(side * 1.5, 1)
    ctx.quadraticCurveTo(side * 12, -1, side * 11, -13)
    ctx.lineTo(side * 7.5, -8)
    ctx.quadraticCurveTo(side * 8, -3, side * 1.5, -2)
    ctx.closePath()
    ctx.fill(); ctx.stroke()
  }
  ctx.restore()

  drawCuteFlower(ctx, CX - 36, 30, 8.2, coral, '#fde047', -0.2, '#881337')
  drawCuteFlower(ctx, CX + 36, 30, 8.2, lilac, '#fde047', 0.2, '#581c87')

  // Estrela-do-mar coral com pontinhos no flanco superior esquerdo + concha no direito
  ctx.save()
  ctx.translate(CX - 76, 62)
  ctx.rotate(-0.35 + Math.sin(phase) * 0.05)
  ctx.fillStyle = coral; ctx.strokeStyle = '#881337'; ctx.lineWidth = 1.5
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10 - Math.PI / 2
    const r = i % 2 === 0 ? 11.5 : 5.0
    const x = Math.cos(a) * r; const y = Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
  }
  ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#fff1f2'
  ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, TAU); ctx.fill()
  ctx.restore()

  drawScallopShell(ctx, CX + 76, 62, 0.35 - Math.sin(phase) * 0.05, 0.85, lilac)

  // Concha aberta na base com abas translúcidas de cauda de sereia e pérola brilhante
  ctx.save()
  ctx.translate(CX, 214)
  for (const side of [-1, 1]) {
    ctx.fillStyle = hexToRgba('#5eead4', 0.86)
    ctx.strokeStyle = '#115e59'; ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(0, 2)
    ctx.quadraticCurveTo(side * 18, -12, side * 28, -4)
    ctx.quadraticCurveTo(side * 22, 8, 0, 6)
    ctx.closePath(); ctx.fill(); ctx.stroke()
  }
  ctx.restore()
  drawScallopShell(ctx, CX, 214, 0, 1, lilac)
  drawPearl(ctx, CX, 212, 5.6, '#fbcfe8')

  // Pérolas nacaradas e bolhinhas cristalinas subindo
  for (const side of [-1, 1]) {
    drawPearl(ctx, CX + side * 74, 190, 4.4, '#e9d5ff')
    drawPearl(ctx, CX + side * 88, 168, 3.6, '#99f6e4')
    const by = 132 - ((phase * 14 + (side + 1) * 18) % 52)
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)'
    ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.arc(CX + side * 107, by, 3.8, 0, TAU); ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    ctx.beginPath(); ctx.arc(CX + side * 107 - 1.2, by - 1.2, 1.1, 0, TAU); ctx.fill()
  }
}

function drawBelle(ctx, preset, phase) {
  const [gold, roseRed, cream] = preset.colors
  drawSoftRing(ctx, { outerCol: gold, midCol: '#eab308', innerCol: cream, strokeCol: '#713f12', radius: 96, width: 12, glowCol: gold, glowBlur: 14 })

  // Arabescos dourados no topo + rosa vermelha encantada na base
  ctx.save()
  ctx.translate(CX, 24)
  ctx.strokeStyle = '#fef08a'
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(side * 16, -12, side * 30, 6, side * 18, 9)
    ctx.stroke()
  }
  ctx.restore()

  ctx.save()
  ctx.shadowColor = roseRed
  ctx.shadowBlur = 12
  drawRose(ctx, CX, 214, 15.5, '#9f1239', roseRed, '#fda4af', phase * 0.2)
  ctx.restore()

  // Pétalas rubras + brilhos dourados orbitando
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + phase * 0.45
    const [px, py] = pt(a, 108)
    if (i % 2 === 0) {
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(a + phase)
      ctx.fillStyle = roseRed
      ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 3.2, 0.3, 0, TAU); ctx.fill()
      ctx.restore()
    } else {
      star4(ctx, px, py, 5.5, phase + i, '#fef08a', 0.92)
    }
  }
}

export function drawPrincessDecor(ctx, preset, phase) {
  switch (preset.motif) {
    case 'princess_tiana': return drawTiana(ctx, preset, phase)
    case 'princess_rapunzel': return drawRapunzel(ctx, preset, phase)
    case 'princess_snowwhite': return drawSnowWhite(ctx, preset, phase)
    case 'princess_ariel': return drawAriel(ctx, preset, phase)
    case 'princess_belle': return drawBelle(ctx, preset, phase)
  }
}
