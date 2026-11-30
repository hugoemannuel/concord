import { CX, CY, TAU, pt, drawPixelGrid } from './core.js'

const COIN_FRAMES = [
  ['.KKKKK.', 'KYYYYYK', 'KYWYYYK', 'KYWYYYK', 'KYWYYYK', 'KYYYYYK', '.KKKKK.'],
  ['..KKK..', '.KYYYK.', '.KYWYK.', '.KYWYK.', '.KYWYK.', '.KYYYK.', '..KKK..'],
  ['...K...', '..KYK..', '..KWK..', '..KWK..', '..KWK..', '..KYK..', '...K...'],
  ['..KKK..', '.KYYYK.', '.KYWYK.', '.KYWYK.', '.KYWYK.', '.KYYYK.', '..KKK..']
]

const HEART_8BIT = [
  '.KK...KK.',
  'KRRK.KRRK',
  'KRWRRRRRK',
  'KRRRRRRRK',
  '.KRRRRRK.',
  '..KRRRK..',
  '...KRK...',
  '....K....'
]

const STAR_16BIT = [
  '....KK....',
  '...KYYK...',
  '.KKYYYYKK.',
  'KYYYYYYYYK',
  '.KYKYYKYK.',
  '..KYYYYK..',
  '.KYYKKYYK.',
  'KKK....KKK'
]

const SPARK_4PX = [
  '.W.',
  'WWW',
  '.W.'
]

const CLOUD_8BIT = [
  '...BBBB...',
  '..BWWWWB..',
  '.BWWWWWWB.',
  'BWWWWWWWWB',
  'BWWCCCCWWB',
  '.BBBBBBBB.'
]

const SWORD_8BIT = [
  '......KK',
  '.....KCCK',
  '....KCCWK',
  '...KCCWK.',
  '.KKCCWK..',
  'KGGGWK...',
  '.KGGK....',
  'KBGKK....',
  'KK.......'
]

const SHIELD_8BIT = [
  '.KKKKKK.',
  'KBBBBBBK',
  'KBYWWYBK',
  'KBYWWYBK',
  '.KBBBBK.',
  '..KBBK..',
  '...KK...'
]

const DPAD_8BIT = [
  '..KK..',
  '.KDDK.',
  'KKDDKK',
  'KDDDDK',
  'KKDDKK',
  '.KDDK.',
  '..KK..'
]

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

/** Borda em degraus pixelados reais (sem linhas suaves anti-aliased). */
function drawPixelRing(ctx, radius, outerCol, midCol, innerCol, step = 4, steps = 68) {
  ctx.save()
  ctx.imageSmoothingEnabled = false
  const drawPass = (r, sz, col) => {
    ctx.fillStyle = col
    for (let i = 0; i < steps; i++) {
      const [x, y] = pt((i * TAU) / steps, r)
      const gx = Math.round((x - sz / 2) / step) * step
      const gy = Math.round((y - sz / 2) / step) * step
      ctx.fillRect(gx, gy, sz, sz)
    }
  }
  drawPass(radius, step * 3.5, outerCol)
  drawPass(radius, step * 2.2, midCol)
  if (innerCol) drawPass(radius - 2, step * 1.2, innerCol)
  ctx.restore()
}

function drawGold8Bit(ctx, preset, phase) {
  const [gold, bronze, cream] = preset.colors
  drawPixelRing(ctx, 98, '#451a03', bronze, gold, 4, 72)
  drawPixelRing(ctx, 98, gold, gold, cream, 4, 72)
  // 4 cantos de moldura ornamentada com gemas pixeladas
  const gems = ['#ef4444', '#22c55e', '#38bdf8', '#a855f7']
  for (let i = 0; i < 4; i++) {
    const [gx, gy] = pt((i * TAU) / 4 + Math.PI / 4, 102)
    px(ctx, gx - 10, gy - 10, 20, 20, '#451a03')
    px(ctx, gx - 8, gy - 8, 16, 16, gold)
    px(ctx, gx - 4, gy - 4, 8, 8, gems[i])
    px(ctx, gx - 3, gy - 3, 3, 3, '#ffffff')
  }
  for (let i = 0; i < 6; i++) {
    const [sx, sy] = pt((i * TAU) / 6 + phase * 0.5, 102)
    drawPixelGrid(ctx, sx, sy, 3, SPARK_4PX, { W: cream })
  }
}

function drawArcadeCoins(ctx, preset, phase) {
  const [gold, amber, cream] = preset.colors
  drawPixelRing(ctx, 97, '#09090b', '#1e293b', '#38bdf8', 4, 68)
  // Luzes alternadas de gabinete arcade ao longo do anel
  for (let i = 0; i < 16; i++) {
    const [lx, ly] = pt((i * TAU) / 16, 97)
    const lit = (i + Math.round(phase * 2)) % 2 === 0
    px(ctx, lx - 3, ly - 3, 6, 6, lit ? '#22d3ee' : amber)
  }
  // 8 moedas pixeladas grandes girando em 3D
  const frameIdx = Math.floor(((phase / TAU) * 8) % 4)
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + phase * 0.35
    const [cx, cy] = pt(a, 102)
    const grid = COIN_FRAMES[(frameIdx + i) % 4]
    drawPixelGrid(ctx, cx, cy, 3.2, grid, { K: '#451a03', Y: gold, W: cream })
    if (i % 2 === 0) drawPixelGrid(ctx, cx + 12, cy - 10, 2.5, SPARK_4PX, { W: '#ffffff' })
  }
}

function drawPixelFire(ctx, preset, phase) {
  const [red, orange, yellow] = preset.colors
  ctx.save()
  ctx.imageSmoothingEnabled = false
  for (let i = 0; i < 36; i++) {
    const a = (i * TAU) / 36
    const h = 14 + Math.round((Math.sin(phase * 3 + i * 1.4) + 1) * 7)
    for (let r = 88; r <= 96 + h; r += 4) {
      const [fx, fy] = pt(a, r)
      const col = r < 94 ? '#fef9c3' : r < 100 ? yellow : r < 106 ? orange : red
      px(ctx, Math.round(fx / 4) * 4, Math.round(fy / 4) * 4, 6, 6, col)
    }
  }
  ctx.restore()
}

function drawTvGlitch(ctx, preset, phase) {
  const [cyan, pink, light] = preset.colors
  drawPixelRing(ctx, 97, '#09090b', '#334155', '#475569', 4, 68)
  // Antenas pixeladas de orelha de coelho no topo
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      px(ctx, CX + s * (10 + k * 4), 24 - k * 4, 5, 5, '#cbd5e1')
    }
  }
  // Barras coloridas SMPTE no topo esquerdo + estática animada
  const smpte = ['#f8fafc', '#facc15', cyan, '#22c55e', pink, '#ef4444']
  smpte.forEach((col, i) => px(ctx, 20 + i * 6, 40, 6, 12, col))
  // Fatias de glitch RGB deslocando horizontalmente
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + Math.floor(phase * 3) * 0.4
    const [gx, gy] = pt(a, 102)
    px(ctx, gx - 14, gy - 4, 28, 4, i % 2 ? cyan : pink)
    px(ctx, gx - 6, gy + 2, 16, 4, light)
  }
}

export function drawRetro(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  ctx.save()
  ctx.imageSmoothingEnabled = false
  switch (preset.motif) {
    case 'pixel_gold':
      drawGold8Bit(ctx, preset, phase)
      break
    case 'pixel_coins':
      drawArcadeCoins(ctx, preset, phase)
      break
    case 'pixel_hearts': {
      const ringDark = preset.colors[3] || '#7f1d1d'
      drawPixelRing(ctx, 97, '#18181b', ringDark, c2, 4, 68)
      const pulse = 3 + Math.round((Math.sin(phase * 2) + 1) * 0.35)
      for (let i = 0; i < 6; i++) {
        const [hx, hy] = pt((i * TAU) / 6 + phase * 0.3, 102)
        drawPixelGrid(ctx, hx, hy, pulse, HEART_8BIT, { K: '#09090b', R: c1, W: c3 })
      }
      break
    }
    case 'pixel_fire':
      drawPixelFire(ctx, preset, phase)
      break
    case 'pixel_tv':
      drawTvGlitch(ctx, preset, phase)
      break
    case 'pixel_stars': {
      const cols = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7']
      for (let i = 0; i < 48; i++) {
        const [rx, ry] = pt((i * TAU) / 48 + phase * 0.25, 97)
        px(ctx, Math.round(rx / 4) * 4 - 4, Math.round(ry / 4) * 4 - 4, 8, 8, cols[i % cols.length])
      }
      for (let i = 0; i < 6; i++) {
        const [sx, sy] = pt((i * TAU) / 6 + phase * 0.4, 103)
        drawPixelGrid(ctx, sx, sy, 3.2, STAR_16BIT, { K: '#18181b', Y: c1 })
      }
      break
    }
    case 'pixel_cloud': {
      drawPixelRing(ctx, 97, '#1e3a8a', c3, c2, 4, 68)
      for (const [cx, cy] of [[CX, 24], [32, 120], [208, 120], [CX, 214]]) {
        drawPixelGrid(ctx, cx, cy, 4, CLOUD_8BIT, { B: '#1e3a8a', W: c1, C: c2 })
      }
      break
    }
    case 'pixel_sword': {
      drawPixelRing(ctx, 97, '#1e293b', '#475569', c1, 4, 68)
      drawPixelGrid(ctx, 44, 48, 4.2, SWORD_8BIT, { K: '#09090b', C: c1, W: c2, G: '#fbbf24', B: c3 })
      drawPixelGrid(ctx, 196, 192, 4.2, SHIELD_8BIT, { K: '#09090b', B: '#3b82f6', Y: '#fbbf24', W: c2 })
      break
    }
    case 'pixel_vhs': {
      drawPixelRing(ctx, 97, '#09090b', c1, '#64748b', 4, 68)
      for (const rx of [42, 198]) {
        px(ctx, rx - 14, 34, 28, 28, '#09090b')
        px(ctx, rx - 10, 38, 20, 20, '#e2e8f0')
        px(ctx, rx - 4, 44, 8, 8, '#09090b')
      }
      const stripes = ['#ef4444', '#f97316', '#facc15', '#38bdf8']
      stripes.forEach((col, i) => {
        px(ctx, 16, 110 + i * 6, 14, 5, col)
        px(ctx, 210, 110 + i * 6, 14, 5, col)
      })
      px(ctx, CX - 26, 204, 52, 18, '#09090b')
      px(ctx, CX - 22, 208, 44, 10, '#22c55e')
      break
    }
    default: {
      // pixel_pad (Controle Retrô)
      drawPixelRing(ctx, 97, '#1e293b', '#94a3b8', c1, 4, 68)
      for (let k = 0; k < 4; k++) px(ctx, CX - 2, 10 + k * 4, 5, 4, '#09090b')
      drawPixelGrid(ctx, 25, 120, 4.2, DPAD_8BIT, { K: '#09090b', D: '#334155' })
      for (const [bx, by, col] of [[208, 120, c3], [222, 120, c2], [215, 110, '#38bdf8'], [215, 130, '#22c55e']]) {
        px(ctx, bx - 4, by - 4, 8, 8, '#09090b')
        px(ctx, bx - 2.5, by - 2.5, 5, 5, col)
      }
      px(ctx, CX - 14, 210, 10, 5, '#1e293b')
      px(ctx, CX + 4, 210, 10, 5, '#1e293b')
    }
  }
  ctx.restore()
}
