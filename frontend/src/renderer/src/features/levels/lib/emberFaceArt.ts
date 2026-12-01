/**
 * A cara do dragão de frente (pré-desenhada uma vez), sem contorno: a pele é
 * a textura de rocha, iluminada de baixo pelo fogo (e com um véu violeta nas
 * sombras de cima); coroa de chifres com anéis, leque de espinhos,
 * sobrancelhas pesadas e presas em silhueta. As rachaduras de lava, os olhos
 * e as narinas ficam numa peça à parte (`paintFaceGlow`), somada por cima e
 * pulsando. A mandíbula é separada para a boca abrir.
 */

const SKULL = [0, -150, 76, -146, 142, -122, 192, -72, 210, -22, 192, 26, 160, 60, 104, 96, 82, 112]
const JAW = [100, 0, 86, 42, 60, 92, 28, 128, 0, 140]

function hornPath(g: CanvasRenderingContext2D, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number): void {
  g.moveTo(x0 - w, y0)
  g.quadraticCurveTo(cx - w * 0.5, cy, x1, y1)
  g.quadraticCurveTo(cx + w * 0.5, cy + w * 0.8, x0 + w, y0 + w * 0.5)
  g.closePath()
}

function spikePath(g: CanvasRenderingContext2D, x: number, y: number, ang: number, len: number, w: number): void {
  g.moveTo(x + Math.cos(ang + 1.57) * w, y + Math.sin(ang + 1.57) * w)
  g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len)
  g.lineTo(x + Math.cos(ang - 1.57) * w, y + Math.sin(ang - 1.57) * w)
  g.closePath()
}

/** Chifres e espinhos de um lado (`s` ±1), no caminho atual. */
function crownPath(g: CanvasRenderingContext2D, s: number): void {
  hornPath(g, s * 100, -118, s * 210, -230, s * 300, -322, 22)
  hornPath(g, s * 150, -96, s * 250, -150, s * 316, -196, 13)
  for (let i = 0; i < 5; i++) spikePath(g, s * 182, -40 + i * 26, s > 0 ? -0.55 + i * 0.32 : Math.PI + 0.55 - i * 0.32, 74 + 34 * Math.sin((i / 4) * Math.PI), 11)
}

function polyPath(g: CanvasRenderingContext2D, half: readonly number[]): void {
  g.moveTo(half[0], half[1])
  for (let i = 2; i < half.length; i += 2) g.lineTo(half[i], half[i + 1])
  for (let i = half.length - 2; i >= 0; i -= 2) g.lineTo(-half[i], half[i + 1])
  g.closePath()
}

function silhouette(g: CanvasRenderingContext2D): void {
  g.beginPath()
  crownPath(g, 1)
  crownPath(g, -1)
  polyPath(g, SKULL)
}

/** Anéis escuros nos chifres e escamas na testa (por cima da pele). */
function details(g: CanvasRenderingContext2D, r: () => number): void {
  g.strokeStyle = 'rgba(0,0,0,.55)'
  g.lineWidth = 4
  for (const s of [1, -1]) {
    for (let i = 1; i < 7; i++) {
      const u = i / 7
      const x = s * ((1 - u) * (1 - u) * 100 + 2 * (1 - u) * u * 210 + u * u * 300)
      const y = (1 - u) * (1 - u) * -118 + 2 * (1 - u) * u * -230 + u * u * -322
      g.beginPath()
      g.arc(x, y, 22 * (1.2 - u), 0, Math.PI * 2)
      g.stroke()
    }
  }
  g.strokeStyle = 'rgba(0,0,0,.3)'
  g.lineWidth = 1.5
  for (let y = -140; y < 100; y += 15) {
    for (let x = -190; x < 190; x += 21) {
      g.beginPath()
      g.arc(x + ((y / 15) % 2) * 10 + (r() - 0.5) * 4, y, 9, 0.2, Math.PI - 0.2)
      g.stroke()
    }
  }
}

/** Luz de baixo (o fogo), véu violeta em cima e as formas escuras da cara. */
function light(g: CanvasRenderingContext2D, top: number, bottom: number): void {
  g.globalCompositeOperation = 'source-atop'
  const warm = g.createLinearGradient(0, bottom, 0, top)
  warm.addColorStop(0, 'rgba(234,88,12,.5)')
  warm.addColorStop(0.3, 'rgba(154,52,18,.18)')
  warm.addColorStop(1, 'rgba(154,52,18,0)')
  g.fillStyle = warm
  g.fillRect(-340, top, 680, bottom - top)
  const cool = g.createRadialGradient(0, top, 0, 0, top, 300)
  cool.addColorStop(0, 'rgba(76,29,149,.35)')
  cool.addColorStop(1, 'rgba(76,29,149,0)')
  g.fillStyle = cool
  g.fillRect(-340, top, 680, bottom - top)
  g.globalCompositeOperation = 'source-over'
}

function fangs(g: CanvasRenderingContext2D, y: number, dir: number, half: number, n: number): void {
  g.beginPath()
  for (let i = 0; i < n; i++) {
    const x0 = -half + (i * 2 * half) / n
    const x1 = x0 + (2 * half) / n
    const len = (i === 1 || i === n - 2 ? 58 : 18 + (i % 2) * 9) * dir
    g.moveTo(x0, y)
    g.quadraticCurveTo(x0 + (x1 - x0) * 0.2, y + len * 0.6, (x0 + x1) / 2, y + len)
    g.quadraticCurveTo(x1 - (x1 - x0) * 0.2, y + len * 0.6, x1, y)
  }
  g.fillStyle = '#120705'
  g.fill()
}

export function paintFace(g: CanvasRenderingContext2D, r: () => number, rock: CanvasPattern | null): void {
  silhouette(g)
  g.fillStyle = rock ?? '#170506'
  g.fill()
  g.globalCompositeOperation = 'source-atop'
  g.fillStyle = 'rgba(6,1,2,.55)'
  g.fillRect(-340, -340, 680, 500)
  // Grão fino da pele (a mesma rocha, menor), para não alisar quando a cara enche a tela.
  if (rock) {
    g.save()
    g.scale(0.35, 0.35)
    g.globalAlpha = 0.45
    g.globalCompositeOperation = 'source-atop'
    g.fillStyle = rock
    g.fillRect(-1000, -1000, 2000, 1500)
    g.restore()
  }
  g.globalCompositeOperation = 'source-over'
  g.save()
  silhouette(g)
  g.clip()
  details(g, r)
  g.restore()
  // Placa do focinho e sobrancelhas de fúria (formas, não traços).
  g.fillStyle = 'rgba(70,24,14,.55)'
  g.beginPath()
  g.moveTo(-56, 20)
  g.lineTo(56, 20)
  g.lineTo(62, 108)
  g.lineTo(-62, 108)
  g.closePath()
  g.fill()
  g.fillStyle = '#050102'
  for (const s of [1, -1]) {
    g.beginPath()
    g.moveTo(s * 26, -58)
    g.lineTo(s * 190, -122)
    g.lineTo(s * 176, -78)
    g.lineTo(s * 40, -30)
    g.closePath()
    g.fill()
  }
  light(g, -330, 150)
  fangs(g, 110, 1, 86, 9)
}

/** Rachaduras que se ramificam a partir de um ponto, com brilho que vaza. */
function crack(g: CanvasRenderingContext2D, r: () => number, x: number, y: number, dir: number, len: number, depth: number): void {
  g.beginPath()
  g.moveTo(x, y)
  let a = dir
  for (let k = 0; k < len; k++) {
    a += (r() - 0.5) * 0.9
    x += Math.cos(a) * 14
    y += Math.sin(a) * 14
    g.lineTo(x, y)
    if (depth > 0 && r() < 0.25) {
      g.stroke()
      crack(g, r, x, y, a + (r() < 0.5 ? 0.9 : -0.9), Math.max(2, len - k - 2), depth - 1)
      g.beginPath()
      g.moveTo(x, y)
    }
  }
  g.stroke()
}

function eye(g: CanvasRenderingContext2D, x: number, y: number, rot: number): void {
  g.save()
  g.translate(x, y)
  g.rotate(rot)
  g.shadowColor = '#fbbf24'
  g.shadowBlur = 30
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.moveTo(-36, 2)
  g.quadraticCurveTo(0, -13, 36, -2)
  g.quadraticCurveTo(0, 9, -36, 2)
  g.fill()
  g.restore()
}

/** A peça somada da cara: rachaduras de lava, olhos e narinas (pulsa por quadro). */
export function paintFaceGlow(g: CanvasRenderingContext2D): void {
  g.save()
  silhouette(g)
  g.clip()
  g.lineCap = 'round'
  g.lineJoin = 'round'
  const starts = [-60, -30, 0, 30, 60, 100, -120, 140]
  for (let pass = 0; pass < 2; pass++) {
    g.shadowColor = '#ea580c'
    g.shadowBlur = pass === 0 ? 28 : 6
    g.strokeStyle = pass === 0 ? 'rgba(234,88,12,.75)' : '#fde68a'
    g.lineWidth = pass === 0 ? 6 : 1.2
    for (let i = 0; i < starts.length; i++) {
      const s = i % 2 ? 1 : -1
      crack(g, seeded(i + 1), s * (40 + (i * 17) % 120), starts[i], Math.PI / 2 + s * 0.6, 7, 2)
    }
  }
  g.restore()
  for (const s of [1, -1]) {
    eye(g, s * 108, -50, s * 0.36)
    g.shadowColor = '#f97316'
    g.shadowBlur = 18
    g.fillStyle = '#fb923c'
    g.beginPath()
    g.ellipse(s * 30, 84, 11, 6, s * 0.5, 0, Math.PI * 2)
    g.fill()
  }
  g.shadowBlur = 0
}

/** Mesmo caminho de rachadura nas duas passadas (brilho e miolo): semente por índice. */
function seeded(i: number): () => number {
  let a = (i * 2654435761) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = Math.imul(a ^ (a >>> 15), a | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export function paintJaw(g: CanvasRenderingContext2D, rock: CanvasPattern | null): void {
  g.beginPath()
  polyPath(g, JAW)
  g.fillStyle = rock ?? '#1a0607'
  g.fill()
  g.globalCompositeOperation = 'source-atop'
  const inner = g.createLinearGradient(0, 0, 0, 144)
  inner.addColorStop(0, 'rgba(251,146,60,.55)')
  inner.addColorStop(0.25, 'rgba(60,14,8,.5)')
  inner.addColorStop(1, 'rgba(0,0,0,.6)')
  g.fillStyle = inner
  g.fillRect(-110, -40, 220, 200)
  // Rachaduras acesas no queixo.
  g.lineCap = 'round'
  for (let pass = 0; pass < 2; pass++) {
    g.shadowColor = '#ea580c'
    g.shadowBlur = pass === 0 ? 24 : 4
    g.strokeStyle = pass === 0 ? 'rgba(234,88,12,.6)' : 'rgba(253,230,138,.8)'
    g.lineWidth = pass === 0 ? 5 : 1
    for (let i = 0; i < 4; i++) crack(g, seeded(40 + i), (i - 1.5) * 40, 20, Math.PI / 2 + (i - 1.5) * 0.3, 6, 1)
  }
  g.shadowBlur = 0
  g.globalCompositeOperation = 'source-over'
  fangs(g, 2, -1, 86, 8)
  g.fillStyle = '#0e0405'
  for (const s of [1, -1]) {
    g.beginPath()
    spikePath(g, s * 40, 128, 1.57 + s * 0.55, 54, 9)
    spikePath(g, s * 92, 60, s > 0 ? 0.4 : Math.PI - 0.4, 50, 9)
    g.fill()
  }
}
