/**
 * A cara do dragão de frente (pré-desenhada uma vez): coroa de chifres,
 * leque de espinhos nas bochechas, sobrancelhas pesadas sobre olhos em fenda
 * brancos de calor, focinho com as narinas acesas, presas, escamas e
 * rachaduras de lava. A luz vem de baixo (a lava). A mandíbula é separada
 * para a boca abrir.
 */

const SKIN = '#170506'
const RIM = '#8a1f12'
const VEIN = '#f97316'

/** Chifre afinando, com anéis. */
function horn(g: CanvasRenderingContext2D, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number): void {
  g.beginPath()
  g.moveTo(x0 - w, y0)
  g.quadraticCurveTo(cx - w * 0.5, cy, x1, y1)
  g.quadraticCurveTo(cx + w * 0.5, cy + w * 0.8, x0 + w, y0 + w * 0.5)
  g.closePath()
  g.fill()
  g.stroke()
  g.save()
  g.clip()
  g.strokeStyle = 'rgba(0,0,0,.7)'
  g.lineWidth = 3
  for (let i = 1; i < 7; i++) {
    const u = i / 7
    const x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1
    const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1
    g.beginPath()
    g.arc(x, y, w * (1.2 - u), 0, Math.PI * 2)
    g.stroke()
  }
  g.restore()
}

function spike(g: CanvasRenderingContext2D, x: number, y: number, ang: number, len: number, w: number): void {
  g.beginPath()
  g.moveTo(x + Math.cos(ang + 1.57) * w, y + Math.sin(ang + 1.57) * w)
  g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len)
  g.lineTo(x + Math.cos(ang - 1.57) * w, y + Math.sin(ang - 1.57) * w)
  g.closePath()
  g.fill()
  g.stroke()
}

/** Um lado (o outro é o espelho): chifres e leque de espinhos. */
function halfCrown(g: CanvasRenderingContext2D): void {
  horn(g, 100, -118, 210, -230, 300, -322, 22)
  horn(g, 150, -96, 250, -150, 316, -196, 13)
  for (let i = 0; i < 5; i++) spike(g, 182, -40 + i * 26, -0.55 + i * 0.32, 74 + 34 * Math.sin((i / 4) * Math.PI), 11)
}

/** Contorno anguloso do crânio (metade direita; a esquerda é o espelho). */
const SKULL = [0, -150, 76, -146, 142, -122, 192, -72, 210, -22, 192, 26, 160, 60, 104, 96, 82, 112]

function skull(g: CanvasRenderingContext2D): void {
  g.beginPath()
  for (let i = 0; i < SKULL.length; i += 2) g.lineTo(SKULL[i], SKULL[i + 1])
  for (let i = SKULL.length - 2; i >= 0; i -= 2) g.lineTo(-SKULL[i], SKULL[i + 1])
  g.closePath()
}

function fangs(g: CanvasRenderingContext2D, y: number, dir: number, half: number, n: number): void {
  g.beginPath()
  for (let i = 0; i < n; i++) {
    const x0 = -half + (i * 2 * half) / n
    const x1 = x0 + (2 * half) / n
    const big = i === 1 || i === n - 2
    const len = (big ? 54 : 16 + (i % 2) * 8) * dir
    g.moveTo(x0, y)
    g.quadraticCurveTo(x0 + (x1 - x0) * 0.2, y + len * 0.6, (x0 + x1) / 2, y + len)
    g.quadraticCurveTo(x1 - (x1 - x0) * 0.2, y + len * 0.6, x1, y)
  }
  g.fillStyle = '#3a1912'
  g.fill()
  g.strokeStyle = '#fdba74'
  g.lineWidth = 1.6
  g.stroke()
}

function eye(g: CanvasRenderingContext2D, x: number, y: number, rot: number): void {
  g.save()
  g.translate(x, y)
  g.rotate(rot)
  g.fillStyle = '#000000'
  g.beginPath()
  g.ellipse(0, 0, 40, 14, 0, 0, Math.PI * 2)
  g.fill()
  g.shadowColor = '#fde68a'
  g.shadowBlur = 22
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.moveTo(-34, 2)
  g.quadraticCurveTo(0, -12, 34, -2)
  g.quadraticCurveTo(0, 8, -34, 2)
  g.fill()
  g.restore()
}

function scales(g: CanvasRenderingContext2D, r: () => number): void {
  g.strokeStyle = 'rgba(0,0,0,.55)'
  g.lineWidth = 1.5
  for (let y = -140; y < 100; y += 16) {
    for (let x = -190; x < 190; x += 22) {
      const ox = x + ((y / 16) % 2) * 11 + (r() - 0.5) * 4
      g.beginPath()
      g.arc(ox, y, 10, 0.2, Math.PI - 0.2)
      g.stroke()
    }
  }
}

function veins(g: CanvasRenderingContext2D, r: () => number): void {
  g.lineCap = 'round'
  for (let i = 0; i < 12; i++) {
    const s = i % 2 === 0 ? 1 : -1
    let x = s * (14 + r() * 150)
    let y = -140 + r() * 210
    g.beginPath()
    g.moveTo(x, y)
    for (let k = 0; k < 5; k++) {
      x += (r() - 0.5) * 36
      y += 8 + r() * 20
      g.lineTo(x, y)
    }
    g.strokeStyle = i % 4 === 0 ? VEIN : '#9a3412'
    g.lineWidth = i % 4 === 0 ? 2 : 1.3
    g.stroke()
  }
}

export function paintFace(g: CanvasRenderingContext2D, r: () => number): void {
  g.fillStyle = SKIN
  g.strokeStyle = RIM
  g.lineWidth = 3
  halfCrown(g)
  g.save()
  g.scale(-1, 1)
  halfCrown(g)
  g.restore()
  skull(g)
  const grad = g.createLinearGradient(0, -150, 0, 112)
  grad.addColorStop(0, '#0e0304')
  grad.addColorStop(0.5, '#1c0607')
  grad.addColorStop(1, '#4a1209')
  g.fillStyle = grad
  g.fill()
  g.stroke()
  g.save()
  skull(g)
  g.clip()
  scales(g, r)
  // Placa do focinho, mais clara, e as sobrancelhas de fúria.
  g.fillStyle = '#2a0c09'
  g.beginPath()
  g.moveTo(-56, 20)
  g.lineTo(56, 20)
  g.lineTo(62, 108)
  g.lineTo(-62, 108)
  g.closePath()
  g.fill()
  g.restore()
  g.fillStyle = '#060102'
  for (const s of [1, -1]) {
    g.beginPath()
    g.moveTo(s * 26, -58)
    g.lineTo(s * 190, -122)
    g.lineTo(s * 176, -78)
    g.lineTo(s * 40, -30)
    g.closePath()
    g.fill()
    g.strokeStyle = '#c2410c'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(s * 40, -30)
    g.lineTo(s * 176, -78)
    g.stroke()
  }
  fangs(g, 110, 1, 86, 9)
  g.globalCompositeOperation = 'lighter'
  veins(g, r)
  for (const s of [1, -1]) {
    eye(g, s * 108, -50, s * 0.36)
    g.fillStyle = VEIN
    g.shadowColor = VEIN
    g.shadowBlur = 14
    g.beginPath()
    g.ellipse(s * 30, 84, 11, 6, s * 0.5, 0, Math.PI * 2)
    g.fill()
    g.shadowBlur = 0
  }
  g.globalCompositeOperation = 'source-over'
}

const JAW = [96, 0, 100, 46, 74, 100, 34, 134, 0, 144]

export function paintJaw(g: CanvasRenderingContext2D): void {
  g.beginPath()
  for (let i = 0; i < JAW.length; i += 2) g.lineTo(JAW[i], JAW[i + 1])
  for (let i = JAW.length - 2; i >= 0; i -= 2) g.lineTo(-JAW[i], JAW[i + 1])
  g.closePath()
  const grad = g.createLinearGradient(0, 0, 0, 144)
  grad.addColorStop(0, '#6a1a0c')
  grad.addColorStop(0.3, '#1a0607')
  grad.addColorStop(1, '#0c0304')
  g.fillStyle = grad
  g.fill()
  g.strokeStyle = RIM
  g.lineWidth = 3
  g.stroke()
  fangs(g, 2, -1, 86, 8)
  g.fillStyle = SKIN
  for (const s of [1, -1]) {
    spike(g, s * 40, 128, 1.57 + s * 0.55, 54, 9)
    spike(g, s * 92, 60, s * 0.4, 50, 9)
  }
  g.globalCompositeOperation = 'lighter'
  g.strokeStyle = '#c2410c'
  g.lineWidth = 1.8
  g.beginPath()
  g.moveTo(-46, 60)
  g.lineTo(-12, 96)
  g.lineTo(0, 134)
  g.moveTo(54, 40)
  g.lineTo(24, 92)
  g.stroke()
  g.globalCompositeOperation = 'source-over'
}
