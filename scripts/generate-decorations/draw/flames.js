import {
  CX, CY, TAU, pt, hexToRgba, glowOrb
} from './core.js'

/** Desenha uma mecha curva e afilada de fogo (larga no arco, ponta fina lambendo para fora). */
function drawSwirlWisp(ctx, aStart, span, rInner, rOuter, outLift, color, glow, blur) {
  const steps = 28
  const outer = []
  const inner = []
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const a = aStart + span * u
    const profile = Math.sin(u * Math.PI) ** 0.72
    const lift = u > 0.55 ? ((u - 0.55) / 0.45) ** 1.4 * outLift : 0
    const sway = Math.sin(u * Math.PI * 2) * 3.2
    const ro = rInner + (rOuter - rInner) * profile + lift + sway
    const ri = rInner + (1 - profile) * 3 + lift * 0.45 + sway * 0.5
    outer.push(pt(a, ro))
    inner.push(pt(a, ri))
  }
  ctx.save()
  if (glow && blur > 0) {
    ctx.shadowColor = glow
    ctx.shadowBlur = blur
  }
  ctx.fillStyle = color
  ctx.beginPath()
  outer.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  for (let i = inner.length - 1; i >= 0; i--) {
    ctx.lineTo(inner[i][0], inner[i][1])
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/**
 * Desenha chamas contínuas e orgânicas envolvendo o avatar em camadas fluidas,
 * sem anel fino nem bolinhas/pétalas repetidas.
 */
export function drawRealFlames(ctx, preset, phase, rng) {
  const [c1, c2, c3] = preset.colors

  // 1. Silhueta contínua turbulenta abraçando o avatar (sem pontos duros nem buracos)
  const steps = 120
  const outer = []
  const inner = []
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU
    const ripple =
      6.5 * Math.sin(2 * a - phase) +
      5.0 * Math.sin(3 * a + phase) +
      3.8 * Math.sin(5 * a - 2 * phase) +
      2.2 * Math.sin(8 * a + phase)
    const upBias = Math.sin(a) < 0 ? 4.5 : 1.5
    outer.push(pt(a, 102 + upBias + Math.max(-5, ripple)))
    inner.push(pt(a, 85 + 2 * Math.sin(3 * a - phase)))
  }

  ctx.save()
  const fireGrad = ctx.createRadialGradient(CX, CY, 82, CX, CY, 118)
  fireGrad.addColorStop(0, c3)
  fireGrad.addColorStop(0.28, c1)
  fireGrad.addColorStop(0.68, c2)
  fireGrad.addColorStop(1, hexToRgba(c2, 0.25))
  ctx.fillStyle = fireGrad
  ctx.shadowColor = c1
  ctx.shadowBlur = 12
  ctx.beginPath()
  outer.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  ctx.closePath()
  for (let i = inner.length - 1; i >= 0; i--) {
    const [x, y] = inner[i]
    if (i === inner.length - 1) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill('evenodd')
  ctx.restore()

  // 2. Grandes labaredas tangenciais assimétricas em S envolvendo o contorno
  const outerSwirls = [
    [phase + 0.1, 1.05, 88, 114, 7],
    [phase + 1.25, 0.95, 87, 112, 8],
    [phase + 2.45, 1.15, 88, 115, 7],
    [phase + 3.65, 0.9, 87, 113, 8],
    [phase + 4.75, 1.05, 88, 114, 7]
  ]
  for (const [a, sp, rIn, rOut, lift] of outerSwirls) {
    drawSwirlWisp(ctx, a, sp, rIn, rOut, lift, hexToRgba(c2, 0.92), c1, 10)
    drawSwirlWisp(ctx, a + 0.08, sp * 0.85, rIn + 1, rOut - 4, lift * 0.65, hexToRgba(c1, 0.92), c1, 6)
  }

  // 3. Fios incandescentes estreitos serpenteando no miolo do fogo (zero bolinhas)
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 + phase + 0.22
    drawSwirlWisp(ctx, a, 0.72, 89, 98, 4, hexToRgba(c3, 0.88), c3, 5)
  }

  // 4. Brasas finas se desprendendo das pontas
  for (let i = 0; i < 10; i++) {
    const seedA = rng() * TAU
    const prog = (rng() + phase / TAU) % 1
    const r = 104 + prog * 15
    const a = seedA + Math.sin(prog * TAU) * 0.09
    const [fx, fy] = pt(a, r)
    glowOrb(ctx, fx, fy, (1 - prog * 0.5) * 4.5, c3, c1, (1 - prog) * 0.85)
  }
}
