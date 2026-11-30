import {
  CX, CY, TAU, pt, hexToRgba, drawRing, star4, glowOrb, drawCrescent, taperedArc
} from './core.js'
import { drawKonohaHeadband } from './anime_symbols.js'
import { drawLightning } from './energy.js'

function drawAkatsukiCloud(ctx, x, y, sc, rot) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(sc, sc)
  const puffs = [
    [-12, 3, 8], [12, 3, 8], [0, -3, 10], [-6, -2, 7.5], [7, -1, 7.5], [0, 4, 8]
  ]
  ctx.fillStyle = '#f8fafc'
  for (const [px, py, r] of puffs) {
    ctx.beginPath()
    ctx.arc(px, py, r + 2.2, 0, TAU)
    ctx.fill()
  }
  ctx.fillStyle = '#dc2626'
  for (const [px, py, r] of puffs) {
    ctx.beginPath()
    ctx.arc(px, py, r, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawDragonBall(ctx, x, y, r, stars) {
  ctx.save()
  ctx.translate(x, y)
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, 1, 0, 0, r)
  g.addColorStop(0, '#fef08a')
  g.addColorStop(0.5, '#f97316')
  g.addColorStop(1, '#c2410c')
  ctx.fillStyle = g
  ctx.strokeStyle = '#7c2d12'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.fill()
  ctx.stroke()
  // Estrelas vermelhas dentro da esfera
  ctx.fillStyle = '#dc2626'
  for (let s = 0; s < stars; s++) {
    const a = (s * TAU) / Math.max(1, stars)
    const dist = stars === 1 ? 0 : r * 0.42
    ctx.beginPath()
    ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, 1.8, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawHanafudaEarring(ctx, x, y, sway) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(sway)
  // Gancho + argola dourada dupla detalhada
  ctx.strokeStyle = '#92400e'
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.arc(0, -23, 4.6, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = '#fde047'
  ctx.lineWidth = 2.0
  ctx.beginPath()
  ctx.arc(0, -23, 4.2, 0, TAU)
  ctx.stroke()

  // Cartão retangular grande 26x42px com borda escura nítida e sombra
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.roundRect(-14, -19, 28, 44, 2.5)
  ctx.fill()
  ctx.fillStyle = '#f8fafc'
  ctx.beginPath()
  ctx.roundRect(-12, -17, 24, 40, 1.5)
  ctx.fill()

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(-12, -17, 24, 40, 1.5)
  ctx.clip()

  // Raios finos radiais do sol nascente até o topo do cartão
  ctx.strokeStyle = '#ef4444'
  ctx.lineWidth = 1.4
  for (let i = -5; i <= 5; i++) {
    const a = (i / 5) * 0.92
    ctx.beginPath()
    ctx.moveTo(0, -4)
    ctx.lineTo(Math.sin(a) * 18, -4 - Math.cos(a) * 18)
    ctx.stroke()
  }
  // Disco solar vermelho intenso
  ctx.fillStyle = '#dc2626'
  ctx.beginPath()
  ctx.arc(0, -4, 6.4, 0, TAU)
  ctx.fill()
  // Faixa de nuvem/névoa cinza clara no meio
  ctx.fillStyle = 'rgba(203, 213, 225, 0.55)'
  ctx.fillRect(-12, 5, 24, 4)
  // Montanhas em camadas na base (pico cinza-ardósia + sombra azul-marinho)
  ctx.fillStyle = '#475569'
  ctx.beginPath()
  ctx.moveTo(-12, 23)
  ctx.lineTo(-4, 7)
  ctx.lineTo(3, 16)
  ctx.lineTo(10, 9)
  ctx.lineTo(12, 23)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#1e293b'
  ctx.beginPath()
  ctx.moveTo(-12, 23)
  ctx.lineTo(-4, 12)
  ctx.lineTo(4, 19)
  ctx.lineTo(12, 13)
  ctx.lineTo(12, 23)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  ctx.restore()
}

function drawSharinganEye(ctx, preset, phase) {
  const [crimson, black, amaterasu] = preset.colors
  // Chamas negras de Amaterasu com brilho roxo
  drawRing(ctx, 97, 15, amaterasu, 0.72, 16)
  drawRing(ctx, 96, 10, '#09090b', 0.98, 4)
  taperedArc(ctx, phase, 1.8, 103, 14, amaterasu, amaterasu, 12)
  taperedArc(ctx, phase + Math.PI, 1.8, 103, 14, amaterasu, amaterasu, 12)
  // Olhos Sharingan girando nas posições 0, 120, 240 graus
  drawRing(ctx, 96, 5, crimson, 0.96, 10)
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 + phase
    const [ex, ey] = pt(a, 101)
    ctx.save()
    ctx.translate(ex, ey)
    ctx.fillStyle = crimson
    ctx.strokeStyle = black
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.arc(0, 0, 11, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = black
    ctx.beginPath()
    ctx.arc(0, 0, 3.2, 0, TAU)
    ctx.fill()
    for (let t = 0; t < 3; t++) {
      const ta = (t * TAU) / 3 + phase * 2
      ctx.beginPath()
      ctx.arc(Math.cos(ta) * 6.4, Math.sin(ta) * 6.4, 2.1, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }
}

export function drawAnimeGear(ctx, preset, phase, rng) {
  const [c1, c2, c3] = preset.colors
  switch (preset.motif) {
    case 'akatsuki_nuvens': {
      drawRing(ctx, 96, 13, c2, 0.96, 4)
      drawRing(ctx, 92, 4.5, c1, 0.96, 8)
      // Gola alta do manto da Akatsuki (exterior preto, interior vermelho) embaixo
      ctx.save()
      ctx.fillStyle = c2
      ctx.strokeStyle = c1
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(CX, CY, 102, Math.PI * 0.2, Math.PI * 0.8)
      ctx.lineWidth = 18
      ctx.strokeStyle = c2
      ctx.stroke()
      ctx.lineWidth = 5
      ctx.strokeStyle = c1
      ctx.stroke()
      ctx.restore()
      drawKonohaHeadband(ctx, 32, c2, true, phase)
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * 0.16 + (i / 3) * Math.PI * 0.68
        const [cx, cy] = pt(a + Math.sin(phase) * 0.04, 104)
        drawAkatsukiCloud(ctx, cx, cy, 0.92, 0)
      }
      return
    }
    case 'sharingan_anel': return drawSharinganEye(ctx, preset, phase)
    case 'tanjiro_brincos': {
      // Anel xadrez verde e preto estilo haori do Tanjiro
      for (let i = 0; i < 24; i++) {
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = 13
        ctx.beginPath()
        ctx.arc(CX, CY, 96, (i * TAU) / 24, ((i + 1) * TAU) / 24)
        ctx.stroke()
      }
      const sway = Math.sin(phase) * 0.1
      drawHanafudaEarring(ctx, 22, 134, sway)
      drawHanafudaEarring(ctx, 218, 134, -sway)
      taperedArc(ctx, phase, 2.0, 105, 8, hexToRgba('#38bdf8', 0.8), '#38bdf8', 10)
      return
    }
    case 'nezuko_bambu': {
      drawRing(ctx, 96, 12, c1, 0.96, 8)
      for (const side of [-1, 1]) {
        ctx.fillStyle = c3
        ctx.strokeStyle = '#09090b'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(CX + side * 97, 174, 10, 26, side * 0.18, 0, TAU)
        ctx.fill()
        ctx.stroke()
      }
      // Laço rosa icônico no topo esquerdo
      ctx.save()
      ctx.translate(60, 34)
      ctx.rotate(-0.42)
      ctx.fillStyle = c1
      ctx.strokeStyle = '#831843'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(-18, -9, 36, 18, 4)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      // Bambu verde clássico da Nezuko bem visível embaixo
      ctx.save()
      ctx.translate(CX, 212)
      ctx.fillStyle = '#09090b'
      ctx.beginPath()
      ctx.roundRect(-38, -12, 76, 24, 6)
      ctx.fill()
      ctx.fillStyle = c2
      ctx.beginPath()
      ctx.roundRect(-35, -9.5, 70, 19, 5)
      ctx.fill()
      ctx.fillStyle = '#dc2626'
      ctx.fillRect(-35, -3.5, 70, 7)
      ctx.fillStyle = '#15803d'
      ctx.fillRect(-20, -9.5, 4, 19)
      ctx.fillRect(16, -9.5, 4, 19)
      ctx.restore()
      return
    }
    case 'zenitsu_trovao': {
      drawRing(ctx, 96, 13, c1, 0.96, 12)
      // Triângulos brancos do haori amarelo
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12
        const [tx, ty] = pt(a, 96)
        ctx.save()
        ctx.translate(tx, ty)
        ctx.rotate(a + Math.PI / 2)
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.moveTo(0, -6)
        ctx.lineTo(5, 5)
        ctx.lineTo(-5, 5)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      drawLightning(ctx, { colors: [c1, '#ffffff', c2] }, phase, rng)
      return
    }
    case 'pikachu_orelhas': {
      drawRing(ctx, 96, 11, c1, 0.96, 8)
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(CX + side * 50, 32)
        ctx.rotate(side * 0.48 + Math.sin(phase + side) * 0.05)
        ctx.fillStyle = c1
        ctx.strokeStyle = c3
        ctx.lineWidth = 2.6
        ctx.beginPath()
        ctx.ellipse(0, -18, 12, 32, 0, 0, TAU)
        ctx.fill()
        ctx.stroke()
        // Ponta preta da orelha
        ctx.fillStyle = c3
        ctx.beginPath()
        ctx.ellipse(0, -34, 9.5, 13, 0, 0, TAU)
        ctx.fill()
        ctx.restore()
        // Bochecha vermelha brilhante nas laterais
        glowOrb(ctx, CX + side * 98, 148, 14, c2, c2, 0.92)
      }
      return
    }
    case 'eva_unidade01': {
      drawRing(ctx, 96, 12, c1, 0.96, 10)
      drawRing(ctx, 102, 4.5, c2, 0.96, 12)
      // Ombreiras altas roxo e verde neon nas laterais
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(CX + side * 102, 108)
        ctx.fillStyle = c1
        ctx.strokeStyle = '#09090b'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(-7, 26)
        ctx.lineTo(side * 9, -28)
        ctx.lineTo(side * -5, -24)
        ctx.lineTo(-10, 26)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = c2
        ctx.fillRect(-4, -12, 8, 14)
        ctx.restore()
      }
      // Chifre central grande frontal característico do EVA-01
      ctx.save()
      ctx.translate(CX, 26)
      ctx.fillStyle = c1
      ctx.strokeStyle = '#09090b'
      ctx.lineWidth = 2.6
      ctx.beginPath()
      ctx.moveTo(-14, 14)
      ctx.lineTo(0, -26)
      ctx.lineTo(14, 14)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = c2
      ctx.fillRect(-4.5, 0, 9, 12)
      ctx.restore()
      taperedArc(ctx, phase, 1.5, 105, 8, hexToRgba(c3, 0.85), c3, 10)
      return
    }
    case 'sailor_tiara': {
      drawRing(ctx, 96, 10, c2, 0.92, 12)
      // Tiara dourada em V no topo com gema rubi e lua crescente
      ctx.save()
      ctx.translate(CX, 26)
      ctx.fillStyle = c1
      ctx.strokeStyle = '#b45309'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(-46, -4)
      ctx.lineTo(0, 12)
      ctx.lineTo(46, -4)
      ctx.lineTo(0, -8)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = c3
      ctx.beginPath()
      ctx.ellipse(0, 0, 5.5, 8, 0, 0, TAU)
      ctx.fill()
      ctx.restore()
      drawCrescent(ctx, CX, 208, 18, Math.PI * 0.5, c1)
      for (let i = 0; i < 8; i++) {
        const [sx, sy] = pt((i * TAU) / 8 + phase, 105)
        star4(ctx, sx, sy, 6.5, phase, '#ffffff', 0.94)
      }
      return
    }
    default: {
      // dragon_esferas
      drawRing(ctx, 96, 10, '#facc15', 0.88, 14)
      taperedArc(ctx, phase, 2.2, 101, 10, hexToRgba(c3, 0.8), c3, 12)
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7 + phase * 0.25
        const [bx, by] = pt(a, 102)
        drawDragonBall(ctx, bx, by, 12.5, i + 1)
      }
    }
  }
}
