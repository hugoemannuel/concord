import {
  CX, CY, TAU, pt, hexToRgba, drawHeart, fluffyCloud, star4, star5, taperedArc
} from './core.js'
import {
  drawSoftRing, drawSatinBow, drawCuteFlower, drawPearl, drawFacetedHeart, drawTiara, drawStrawberry, drawSparkleOrbit
} from './sweet_helpers.js'
import { drawSanrioDecor } from './sweet_sanrio.js'
import { drawPrincessDecor } from './sweet_princesses.js'

function drawBarbieGlam(ctx, preset, phase) {
  const [hotPink, lightPink, white] = preset.colors
  drawSoftRing(ctx, { outerCol: hotPink, midCol: '#db2777', innerCol: lightPink, strokeCol: '#831843', radius: 96, width: 12.5, glowCol: hotPink, glowBlur: 16 })

  // Glitter fashion no aro
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16 + phase * 0.35
    const [gx, gy] = pt(a, 96 + (i % 2 === 0 ? -2.5 : 2.5))
    const pulse = 0.55 + 0.45 * Math.sin(phase * 3 + i)
    star4(ctx, gx, gy, 3.8 * pulse + 1.5, phase + i, white, 0.9)
  }

  // Coroa fashion rosa-dourada no topo + coração gema + joias laterais
  drawTiara(ctx, CX, 23, 1.02, ['#fef08a', '#f9a8d4', '#be185d'], hotPink, phase)
  drawSatinBow(ctx, CX, 213, 0.96, 0, hotPink, lightPink, '#9d174d', phase, true)
  drawFacetedHeart(ctx, CX, 212, 8.2, 0, white, hotPink, '#831843')
  drawFacetedHeart(ctx, CX - 95, CY, 6.2, -0.35, white, lightPink, '#be185d')
  drawFacetedHeart(ctx, CX + 95, CY, 6.2, 0.35, white, lightPink, '#be185d')
  drawSparkleOrbit(ctx, 8, 109, phase, hotPink, 6.2)
}

function drawCoquetteBow(ctx, preset, phase) {
  const [blush, rose, cream] = preset.colors
  // Rendinha ondulada romântica ao redor
  for (let i = 0; i < 28; i++) {
    const a = (i * TAU) / 28
    const [rx, ry] = pt(a, 101.5)
    ctx.fillStyle = cream
    ctx.strokeStyle = rose
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(rx, ry, 3.6, 0, TAU); ctx.fill(); ctx.stroke()
  }
  drawSoftRing(ctx, { outerCol: blush, midCol: rose, innerCol: cream, strokeCol: '#9d174d', radius: 95, width: 10.5, glowCol: rose, glowBlur: 12 })

  // Grande laço Coquette de cetim com fitas longas no topo + lacinhos laterais bem visíveis
  drawSatinBow(ctx, CX, 25, 1.24, Math.sin(phase) * 0.04, rose, cream, '#be185d', phase, true)
  drawSatinBow(ctx, CX - 78, 178, 0.78, -0.5, rose, cream, '#be185d', phase + 1)
  drawSatinBow(ctx, CX + 78, 178, 0.78, 0.5, rose, cream, '#be185d', phase + 2)

  for (let i = 0; i < 5; i++) {
    const a = 0.7 + (i * (TAU - 1.4)) / 4 + Math.sin(phase + i) * 0.05
    const [hx, hy] = pt(a, 109)
    drawHeart(ctx, hx, hy, 5.8, Math.sin(phase + i) * 0.2, rose, true)
  }
}

function drawStrawberrySweet(ctx, preset, phase) {
  const [red, green, cream] = preset.colors
  drawSoftRing(ctx, { outerCol: cream, midCol: '#fecdd3', innerCol: '#ffffff', strokeCol: '#9f1239', radius: 95, width: 11.5, glowCol: '#fb7185', glowBlur: 11 })

  // Morangos vermelhos doces e florzinhas brancas distribuídos pelo contorno
  for (const [ang, s, rot] of [[-Math.PI * 0.68, 0.92, -0.3], [-Math.PI * 0.32, 0.92, 0.3], [Math.PI * 0.5, 1.02, 0]]) {
    const [sx, sy] = pt(ang, 100)
    drawStrawberry(ctx, sx, sy, s, rot + Math.sin(phase + ang) * 0.05)
  }
  for (const ang of [-Math.PI * 0.5, Math.PI * 0.16, Math.PI * 0.84]) {
    const [fx, fy] = pt(ang, 99)
    drawCuteFlower(ctx, fx, fy, 8.2, '#ffffff', '#facc15', phase * 0.3 + ang, '#9f1239')
  }
  drawSparkleOrbit(ctx, 6, 109, phase, red, 5)
}

function drawCottonCandy(ctx, preset, phase) {
  const [pink, blue, cream] = preset.colors
  drawSoftRing(ctx, { outerCol: pink, midCol: blue, innerCol: '#ffffff', strokeCol: '#7e22ce', radius: 95, width: 11, glowCol: pink, glowBlur: 14 })

  // Nuvens açucaradas fofinhas em rosa e azul-bebê
  const bob = Math.sin(phase) * 2.4
  fluffyCloud(ctx, CX - 78, 56 + bob, 0.98, '#fce7f3', pink, '#db2777')
  fluffyCloud(ctx, CX + 78, 56 - bob, 0.98, '#e0f2fe', blue, '#2563eb')
  fluffyCloud(ctx, CX - 56, 202 - bob, 1.05, '#e0f2fe', blue, '#2563eb')
  fluffyCloud(ctx, CX + 56, 202 + bob, 1.05, '#fce7f3', pink, '#db2777')

  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + phase * 0.45
    const [sx, sy] = pt(a, 109)
    star5(ctx, sx, sy, 6.2, phase + i, i % 2 === 0 ? cream : '#ffffff')
  }
}

function drawCrystalHeart(ctx, preset, phase) {
  const [rose, pastel, ice] = preset.colors
  drawSoftRing(ctx, { outerCol: pastel, midCol: rose, innerCol: ice, strokeCol: '#9d174d', radius: 95, width: 11, glowCol: rose, glowBlur: 14 })

  // Mini asinhas angelicais + gema de coração de quartzo rosa na base e no topo
  for (const [cy, dir] of [[24, 1], [214, -1]]) {
    ctx.save()
    ctx.translate(CX, cy)
    for (const side of [-1, 1]) {
      ctx.fillStyle = ice
      ctx.strokeStyle = '#64748b'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.ellipse(side * 16, 0, 10, 4.4, side * 0.25 * dir, 0, TAU)
      ctx.fill(); ctx.stroke()
    }
    ctx.restore()
  }

  drawFacetedHeart(ctx, CX, 24, 11.8, 0, '#ffffff', rose, '#be185d')
  drawFacetedHeart(ctx, CX, 213, 13.8, 0, ice, rose, '#be185d')

  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + phase * 0.5
    const [hx, hy] = pt(a, 109)
    drawFacetedHeart(ctx, hx, hy, 5.2, Math.sin(phase + i) * 0.25, '#ffffff', pastel, rose)
  }
}

function drawPearlsBow(ctx, preset, phase) {
  const [ivory, rose, gold] = preset.colors
  drawSoftRing(ctx, { outerCol: rose, midCol: ivory, innerCol: gold, strokeCol: '#831843', radius: 95, width: 7, glowCol: rose, glowBlur: 12 })

  // Colar contínuo de pérolas nacaradas ao redor do avatar
  const count = 28
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count
    const [px, py] = pt(a, 95)
    drawPearl(ctx, px, py, i % 2 === 0 ? 5.2 : 4.2, i % 2 === 0 ? rose : '#fde68a')
  }

  // Laços elegantes rosa-champanhe no topo e na base
  drawSatinBow(ctx, CX, 23, 1.02, Math.sin(phase) * 0.03, rose, ivory, '#be185d', phase, true)
  drawSatinBow(ctx, CX, 215, 0.85, 0, gold, '#fef9c3', '#b45309', phase)
  drawSparkleOrbit(ctx, 6, 109, phase, '#fef08a', 5.2)
}

function drawGlossEarShape(ctx, len, wid, colDark, colMid, colLight, rimCol, isTilted) {
  const g = ctx.createLinearGradient(-wid, -len, wid * 1.1, 4)
  g.addColorStop(0, colDark)
  g.addColorStop(0.5, colMid)
  g.addColorStop(1, colDark)

  ctx.fillStyle = g
  ctx.strokeStyle = rimCol
  ctx.lineWidth = 2.1
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(-wid * 0.38, 4)
  ctx.bezierCurveTo(-wid * 1.18, -len * 0.34, -wid * 0.92, -len * 0.94, 0, -len)
  ctx.bezierCurveTo(wid * 0.95, -len * 0.94, wid * 1.18, -len * 0.32, wid * 0.4, 4)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Brilho interno de volume laqueado
  ctx.fillStyle = hexToRgba(colLight, 0.3)
  ctx.beginPath()
  ctx.ellipse(0, -len * 0.52, wid * 0.42, len * 0.32, 0, 0, TAU)
  ctx.fill()

  // Mancha especular líquida preenchida em branco brilhante estilo foto gloss/vinil
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
  ctx.beginPath()
  if (isTilted) {
    ctx.moveTo(-wid * 0.54, -len * 0.16)
    ctx.bezierCurveTo(-wid * 0.68, -len * 0.44, -wid * 0.2, -len * 0.66, -wid * 0.4, -len * 0.88)
    ctx.quadraticCurveTo(-wid * 0.12, -len * 0.72, -wid * 0.24, -len * 0.44)
    ctx.quadraticCurveTo(-wid * 0.38, -len * 0.26, -wid * 0.54, -len * 0.16)
  } else {
    ctx.moveTo(wid * 0.46, -len * 0.18)
    ctx.bezierCurveTo(wid * 0.66, -len * 0.48, wid * 0.48, -len * 0.78, wid * 0.16, -len * 0.86)
    ctx.quadraticCurveTo(wid * 0.34, -len * 0.55, wid * 0.22, -len * 0.2)
    ctx.closePath()
  }
  ctx.fill()

  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)'
  ctx.beginPath()
  ctx.ellipse(isTilted ? wid * 0.32 : -wid * 0.34, -len * 0.42, wid * 0.16, len * 0.22, isTilted ? 0.1 : -0.1, 0, TAU)
  ctx.fill()
}

function drawGlossBunnyEars(ctx, preset, phase) {
  const [baseCol, midCol, shineCol] = preset.colors
  const isBlack = baseCol === '#18181b'
  const isWhite = baseCol === '#f8fafc'
  const strokeCol = isBlack ? '#71717a' : isWhite ? '#475569' : '#831843'
  const glowCol = isBlack ? '#a1a1aa' : isWhite ? '#bae6fd' : baseCol
  const earDark = isBlack ? '#09090b' : isWhite ? '#cbd5e1' : '#be185d'
  const earMid = isBlack ? '#27272a' : isWhite ? '#f8fafc' : baseCol
  const earLight = isBlack ? '#71717a' : isWhite ? '#ffffff' : midCol

  drawSoftRing(ctx, { outerCol: earMid, midCol: earDark, innerCol: shineCol, strokeCol, radius: 96, width: 11.5, glowCol, glowBlur: 13 })

  // Brilho líquido especular deslizando pelo arco gloss
  taperedArc(ctx, phase - 0.5, 1.3, 96, 4.2, hexToRgba(shineCol, 0.82), shineCol, 8)
  taperedArc(ctx, phase + Math.PI - 0.3, 0.9, 96, 3.2, hexToRgba(shineCol, 0.65), shineCol, 6)

  // Faixa de tiara gloss larga no topo ligando as orelhas com reflexo curvo
  ctx.save()
  ctx.strokeStyle = strokeCol
  ctx.lineWidth = 15.5
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(CX, CY, 96, Math.PI * 1.25, Math.PI * 1.75); ctx.stroke()
  ctx.strokeStyle = earMid
  ctx.lineWidth = 11.5
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'
  ctx.lineWidth = 2.8
  ctx.beginPath(); ctx.arc(CX, CY, 92, Math.PI * 1.38, Math.PI * 1.62); ctx.stroke()
  ctx.restore()

  // Orelhas grandes e esculturais ancoradas na diagonal superior (sem cortes em 240x240)
  ctx.save()
  ctx.translate(CX - 50, 41)
  ctx.rotate(-0.36 + Math.sin(phase) * 0.03)
  drawGlossEarShape(ctx, 39, 14, earDark, earMid, earLight, strokeCol, false)
  ctx.restore()

  ctx.save()
  ctx.translate(CX + 36, 34)
  ctx.rotate(1.06 + Math.sin(phase + 1.2) * 0.04)
  drawGlossEarShape(ctx, 56, 15.2, earDark, earMid, earLight, strokeCol, true)
  ctx.restore()

  // Pequenos reflexos estelares sutis no contorno
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + phase * 0.5
    const [sx, sy] = pt(a, 109)
    star4(ctx, sx, sy, 4.8 + (i % 2) * 1.2, phase + i, shineCol, 0.86)
  }
}

export function drawDocuraEncanto(ctx, preset, phase) {
  if (preset.motif.startsWith('sanrio_')) return drawSanrioDecor(ctx, preset, phase)
  if (preset.motif.startsWith('princess_')) return drawPrincessDecor(ctx, preset, phase)
  switch (preset.motif) {
    case 'glam_barbie': return drawBarbieGlam(ctx, preset, phase)
    case 'glam_coquette': return drawCoquetteBow(ctx, preset, phase)
    case 'glam_strawberry': return drawStrawberrySweet(ctx, preset, phase)
    case 'glam_cotton_candy': return drawCottonCandy(ctx, preset, phase)
    case 'glam_crystal_heart': return drawCrystalHeart(ctx, preset, phase)
    case 'glam_pearls_bow': return drawPearlsBow(ctx, preset, phase)
    case 'glam_gloss_bunny': return drawGlossBunnyEars(ctx, preset, phase)
  }
}
