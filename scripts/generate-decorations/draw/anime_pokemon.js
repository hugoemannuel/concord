import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, drawFlameTongue, glowOrb, star4
} from './core.js'
import {
  drawPokeRing, drawBulbasaur, drawGengar, drawEevee
} from './anime_pokemon_extra.js'

function drawPokeBolt(ctx, x, y, rot, scale, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(scale, scale)
  ctx.fillStyle = color
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(2, -11); ctx.lineTo(-6, 1); ctx.lineTo(-0.5, 1)
  ctx.lineTo(-3, 11); ctx.lineTo(6, -1); ctx.lineTo(0.5, -1); ctx.closePath()
  ctx.fill(); ctx.stroke()
  ctx.restore()
}

function drawPikachu(ctx, preset, phase) {
  const [yellow, red, black] = preset.colors
  drawPokeRing(ctx, { outerCol: yellow, midCol: '#eab308', innerCol: '#fef9c3', strokeCol: '#713f12', glowCol: yellow, glowBlur: 14 })
  taperedArc(ctx, phase, Math.PI * 0.65, 102, 5.5, hexToRgba('#fef08a', 0.85), '#facc15', 10)

  // Orelhas afiadas amarelas com corte diagonal preto limpo nas pontas
  for (const side of [-1, 1]) {
    const traceEar = () => {
      ctx.beginPath()
      ctx.moveTo(-11, 10); ctx.bezierCurveTo(-13, -13, -5, -27, 0, -31)
      ctx.bezierCurveTo(6, -26, 13, -12, 11, 10); ctx.closePath()
    }
    ctx.save()
    ctx.translate(CX + side * 48, 36)
    ctx.rotate(side * 0.48 + Math.sin(phase + side) * 0.04)
    traceEar()
    ctx.fillStyle = yellow; ctx.fill()

    ctx.save()
    traceEar(); ctx.clip()
    ctx.fillStyle = black
    ctx.beginPath(); ctx.moveTo(-14, -16); ctx.lineTo(14, -20); ctx.lineTo(14, -36); ctx.lineTo(-14, -36); ctx.closePath(); ctx.fill()
    ctx.restore()

    traceEar()
    ctx.strokeStyle = black; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.restore()

    // Bochechas vermelhas luminosas + faíscas elétricas nas laterais
    glowOrb(ctx, CX + side * 98, 146, 12.5, '#fca5a5', red, 0.92)
    ctx.fillStyle = red; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.arc(CX + side * 98, 146, 6.2, 0, TAU); ctx.fill(); ctx.stroke()
    drawPokeBolt(ctx, CX + side * 107, 110 + Math.sin(phase * 3 + side) * 5, side * 0.3, 0.72, '#fef08a')
  }

  // Cauda de raio em zigue-zague à direita inferior
  ctx.save()
  ctx.translate(CX + 72, 184)
  ctx.rotate(0.25 + Math.sin(phase * 2) * 0.06)
  ctx.fillStyle = yellow; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(0, 6); ctx.lineTo(8, 0); ctx.lineTo(6, -6); ctx.lineTo(16, -12)
  ctx.lineTo(12, -20); ctx.lineTo(26, -26); ctx.lineTo(29, -11); ctx.lineTo(17, -6)
  ctx.lineTo(19, 1); ctx.lineTo(9, 6); ctx.lineTo(5, 10); ctx.closePath()
  ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#78350f'
  ctx.fillRect(0, 3, 7, 5)
  ctx.restore()
}

function drawCharizard(ctx, preset, phase) {
  const [orange, teal, gold] = preset.colors
  drawPokeRing(ctx, { outerCol: '#e8833a', midCol: '#d96b27', innerCol: '#f5e6b3', strokeCol: '#4a1f08', glowCol: orange, glowBlur: 14 })
  taperedArc(ctx, phase, Math.PI * 0.65, 102, 5.5, hexToRgba(gold, 0.7), '#e8833a', 10)

  // Asas dracônicas fiéis ao Charizard: braço laranja com garra superior + membrana turquesa recortada
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 74, 78)
    ctx.rotate(side * (0.06 + Math.sin(phase) * 0.045))
    const wg = ctx.createLinearGradient(0, -44, side * 42, 34)
    wg.addColorStop(0, '#2a9bb0'); wg.addColorStop(0.55, '#1d7a8c'); wg.addColorStop(1, '#135563')
    ctx.fillStyle = wg; ctx.strokeStyle = '#4a1f08'; ctx.lineWidth = 2.0; ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(0, 8)
    ctx.quadraticCurveTo(side * 12, -26, side * 22, -48)
    ctx.quadraticCurveTo(side * 35, -38, side * 43, -18)
    ctx.quadraticCurveTo(side * 45, 10, side * 41, 36)
    ctx.quadraticCurveTo(side * 31, 14, side * 22, 22)
    ctx.quadraticCurveTo(side * 11, 10, 0, 22)
    ctx.closePath(); ctx.fill(); ctx.stroke()

    ctx.strokeStyle = '#0e3f4a'; ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(side * 18, -32); ctx.quadraticCurveTo(side * 22, -4, side * 22, 21)
    ctx.moveTo(side * 18, -30); ctx.quadraticCurveTo(side * 32, 0, side * 41, 34)
    ctx.stroke()

    // Borda alaranjada superior da asa + ponta/garra no cotovelo
    ctx.strokeStyle = '#4a1f08'; ctx.lineWidth = 6.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(0, 8); ctx.quadraticCurveTo(side * 12, -26, side * 22, -48)
    ctx.lineTo(side * 25, -55); ctx.moveTo(side * 22, -48)
    ctx.quadraticCurveTo(side * 35, -38, side * 43, -18)
    ctx.quadraticCurveTo(side * 45, 10, side * 41, 36)
    ctx.stroke()
    ctx.strokeStyle = '#e8833a'; ctx.lineWidth = 3.6; ctx.stroke()
    ctx.restore()
  }

  // Faixa creme característica do ventre na base do aro + chifres lisos inclinados no topo
  ctx.save()
  ctx.strokeStyle = '#4a1f08'; ctx.lineWidth = 7.5; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(CX, CY, 94, Math.PI * 0.34, Math.PI * 0.66); ctx.stroke()
  ctx.strokeStyle = '#f5e6b3'; ctx.lineWidth = 4.6; ctx.stroke()
  ctx.restore()

  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 27, 27)
    ctx.rotate(side * 0.58)
    ctx.fillStyle = '#e8833a'; ctx.strokeStyle = '#4a1f08'; ctx.lineWidth = 1.9
    ctx.beginPath()
    ctx.moveTo(-6, 5); ctx.quadraticCurveTo(-4, -15, -1, -24); ctx.quadraticCurveTo(4, -23, 4, -12)
    ctx.quadraticCurveTo(6, -2, 6, 5); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.restore()
  }

  // Cauda curvada à direita inferior com lado creme + única chama viva na ponta
  ctx.save()
  ctx.strokeStyle = '#4a1f08'; ctx.lineWidth = 10.5; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(CX + 26, 209); ctx.quadraticCurveTo(CX + 76, 205, CX + 94, 166); ctx.stroke()
  ctx.strokeStyle = '#e8833a'; ctx.lineWidth = 7.0; ctx.stroke()
  ctx.strokeStyle = '#f5e6b3'; ctx.lineWidth = 2.6
  ctx.beginPath(); ctx.moveTo(CX + 32, 211); ctx.quadraticCurveTo(CX + 78, 207, CX + 94, 170); ctx.stroke()
  ctx.restore()

  const sway = Math.sin(phase * 2) * 0.12
  drawFlameTongue(ctx, CX + 94, 164, sway, 34, 17, '#dc2626', '#f97316', 0.24)
  drawFlameTongue(ctx, CX + 94, 164, sway, 23, 11, '#f97316', '#fef08a', 0.2)

  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4 + phase * 0.55 + 0.35
    const [ex, ey] = pt(a, 110)
    glowOrb(ctx, ex, ey, 4.2, '#ffffff', gold, 0.9)
  }
}

function drawSquirtle(ctx, preset, phase) {
  const [aqua, brown, cream] = preset.colors
  drawPokeRing(ctx, { outerCol: aqua, midCol: '#0284c7', innerCol: '#e0f2fe', strokeCol: '#0c4a6e', glowCol: aqua, glowBlur: 15 })
  taperedArc(ctx, phase, Math.PI * 0.8, 102, 8, hexToRgba('#ffffff', 0.8), aqua, 10)
  taperedArc(ctx, phase + Math.PI, Math.PI * 0.8, 102, 8, hexToRgba(aqua, 0.82), '#0284c7', 10)

  // Óculos pontudos icônicos do líder do Esquadrão Squirtle com reflexos duplos
  ctx.save()
  ctx.translate(CX, 25 + Math.sin(phase) * 1.1)
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.8
  ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(7, -2); ctx.stroke()

  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side, 1)
    ctx.fillStyle = '#09090b'; ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.7; ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(4, -5); ctx.lineTo(36, -15); ctx.lineTo(27, 7); ctx.quadraticCurveTo(11, 10, 4, 2); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.88)'; ctx.lineWidth = 2.1; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(10, 3); ctx.lineTo(22, -8); ctx.stroke()
    ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(18, 4); ctx.lineTo(26, -4); ctx.stroke()
    ctx.restore()
  }
  ctx.restore()

  // Casco detalhado na base + cauda azul espiralada grande à direita
  ctx.save()
  ctx.translate(CX, 213)
  ctx.fillStyle = cream; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.9
  ctx.beginPath(); ctx.ellipse(0, 1, 26, 12.5, 0, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.fillStyle = brown
  ctx.beginPath(); ctx.ellipse(0, 1, 20.5, 8.8, 0, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(-14, 1); ctx.lineTo(14, 1)
  ctx.moveTo(-6, -7); ctx.lineTo(-4, 9)
  ctx.moveTo(6, -7); ctx.lineTo(4, 9); ctx.stroke()
  ctx.restore()

  ctx.save()
  ctx.translate(CX + 78, 178)
  ctx.rotate(Math.sin(phase * 2) * 0.08)
  ctx.fillStyle = aqua; ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = 1.9
  ctx.beginPath(); ctx.ellipse(4, -2, 14, 12, -0.3, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(5, -2, 6.5, 0.2, Math.PI * 1.75); ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.beginPath(); ctx.arc(-1, -6, 2.2, 0, TAU); ctx.fill()
  ctx.restore()

  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1
    const by = 165 - ((phase * 15 + i * 24) % 95)
    const bx = CX + side * (106 + Math.sin(phase * 2 + i) * 3)
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.arc(bx, by, 3.8 + (i % 2), 0, TAU); ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.beginPath(); ctx.arc(bx - 1.2, by - 1.2, 1.1, 0, TAU); ctx.fill()
  }
}

const POKEMON_DRAW = {
  pikachu_orelhas: drawPikachu,
  pokemon_charizard: drawCharizard,
  pokemon_squirtle: drawSquirtle,
  pokemon_bulbasaur: drawBulbasaur,
  pokemon_gengar: drawGengar,
  pokemon_eevee: drawEevee
}

export function drawPokemonDecor(ctx, preset, phase) {
  const fn = POKEMON_DRAW[preset.motif]
  if (!fn) return false
  fn(ctx, preset, phase)
  return true
}
