/**
 * Silhuetas das criaturas da coroação (marco 100), só como caminhos: quem
 * chama decide se pinta escura e contraluz (nos mundos) ou de luz (as
 * essências que convergem). Tudo procedural, centrado em 0,0, montado só na
 * pintura das peças.
 */

type Pt = { x: number; y: number }

/**
 * Corpo de serpente: contorno em volta da linha central `at(u)` (u de 0 a 1)
 * com meia largura `half(u)`. Fecha o caminho (cabeça em u = 0).
 */
export function serpent(
  g: CanvasRenderingContext2D,
  at: (u: number, out: Pt) => void,
  half: (u: number) => number,
  n: number
): void {
  const a = { x: 0, y: 0 }
  const b = { x: 0, y: 0 }
  const side = (sign: number, from: number, to: number, step: number): void => {
    for (let i = from; i !== to + step; i += step) {
      const u = i / n
      at(Math.max(0, u - 0.004), a)
      at(Math.min(1, u + 0.004), b)
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
      const nx = -(b.y - a.y) / len
      const ny = (b.x - a.x) / len
      at(u, a)
      const w = half(u) * sign
      if (i === from && sign > 0) g.moveTo(a.x + nx * w, a.y + ny * w)
      else g.lineTo(a.x + nx * w, a.y + ny * w)
    }
  }
  side(1, 0, n, 1)
  side(-1, n, 0, -1)
  g.closePath()
}

/** Espinhos ao longo de um lado da linha central (de u0 a u1). */
export function spines(
  g: CanvasRenderingContext2D,
  at: (u: number, out: Pt) => void,
  half: (u: number) => number,
  u0: number,
  u1: number,
  count: number,
  tall: number
): void {
  const a = { x: 0, y: 0 }
  const b = { x: 0, y: 0 }
  for (let i = 0; i < count; i++) {
    const u = u0 + ((u1 - u0) * i) / Math.max(1, count - 1)
    at(u - 0.012, a)
    at(u + 0.012, b)
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const nx = (b.y - a.y) / len
    const ny = -(b.x - a.x) / len
    const w = half(u)
    const h = tall * w * (1.1 - 0.5 * ((i * 7) % 3) * 0.3)
    g.moveTo(a.x + nx * w * 0.8, a.y + ny * w * 0.8)
    g.lineTo((a.x + b.x) / 2 + nx * (w + h) - (b.x - a.x) * 1.4, (a.y + b.y) / 2 + ny * (w + h) - (b.y - a.y) * 1.4)
    g.lineTo(b.x + nx * w * 0.8, b.y + ny * w * 0.8)
    g.closePath()
  }
}

/** O leviatã: serpente marinha em S, cabeça à esquerda, crista de espinhos e nadadeira. */
export function leviathanPath(g: CanvasRenderingContext2D, L: number, phase = 0): void {
  const W = L * 0.055
  const at = (u: number, o: Pt): void => {
    o.x = L * (u - 0.5)
    o.y = L * 0.09 * Math.sin(u * Math.PI * 2.3 + phase) * (0.3 + u)
  }
  const half = (u: number): number =>
    u < 0.07 ? W * (0.35 + 0.65 * (u / 0.07)) : W * Math.max(0.04, (1 - (u - 0.07) / 0.93) ** 0.75)
  g.beginPath()
  serpent(g, at, half, 90)
  spines(g, at, half, 0.1, 0.82, 16, 1.5)
  const p = { x: 0, y: 0 }
  // Nadadeira peitoral, varrida para trás.
  at(0.16, p)
  g.moveTo(p.x, p.y + W * 0.6)
  g.quadraticCurveTo(p.x + L * 0.02, p.y + W * 2.6, p.x + L * 0.1, p.y + W * 3.1)
  g.quadraticCurveTo(p.x + L * 0.06, p.y + W * 1.6, p.x + L * 0.07, p.y + W * 0.5)
  g.closePath()
  // Chifres da cabeça.
  at(0.03, p)
  g.moveTo(p.x, p.y - W * 0.5)
  g.lineTo(p.x + L * 0.07, p.y - W * 2.2)
  g.lineTo(p.x + L * 0.035, p.y - W * 0.4)
  g.closePath()
}

/** Ponto do olho do leviatã (para o brilho). */
export function leviathanEye(L: number, phase: number, out: Pt): void {
  out.x = L * (0.02 - 0.5)
  out.y = L * 0.09 * Math.sin(0.02 * Math.PI * 2.3 + phase) * 0.32 - L * 0.012
}

/** Asa de morcego do dragão (direita), ombro em 0,0, abrindo para +x. */
export function wingPath(g: CanvasRenderingContext2D, S: number): void {
  const elbow = { x: S * 0.28, y: -S * 0.2 }
  const wrist = { x: S * 0.52, y: -S * 0.36 }
  const tips = [
    { x: S * 1.0, y: -S * 0.3 },
    { x: S * 0.98, y: S * 0.02 },
    { x: S * 0.8, y: S * 0.26 },
    { x: S * 0.52, y: S * 0.4 },
    { x: S * 0.2, y: S * 0.3 }
  ]
  g.beginPath()
  g.moveTo(0, S * 0.06)
  g.lineTo(0, -S * 0.04)
  g.lineTo(elbow.x, elbow.y)
  g.lineTo(wrist.x, wrist.y)
  g.lineTo(wrist.x + S * 0.1, wrist.y - S * 0.12)
  g.lineTo(wrist.x + S * 0.05, wrist.y)
  g.lineTo(tips[0].x, tips[0].y)
  for (let i = 1; i < tips.length; i++) {
    const a = tips[i - 1]
    const b = tips[i]
    // Membrana recortada entre os dedos (curva para dentro).
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    g.quadraticCurveTo(mx - (mx - wrist.x) * 0.32, my - (my - wrist.y) * 0.32, b.x, b.y)
  }
  g.quadraticCurveTo(S * 0.08, S * 0.2, 0, S * 0.06)
  g.closePath()
}

/** Ossos da asa (do pulso para as pontas), para riscar por cima da membrana. */
export function wingBones(g: CanvasRenderingContext2D, S: number): void {
  const wx = S * 0.52
  const wy = -S * 0.36
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(S * 0.28, -S * 0.2)
  g.lineTo(wx, wy)
  const tips = [
    [1.0, -0.3],
    [0.98, 0.02],
    [0.8, 0.26],
    [0.52, 0.4]
  ]
  for (const [x, y] of tips) {
    g.moveTo(wx, wy)
    g.quadraticCurveTo((wx + x * S) / 2 + S * 0.02, (wy + y * S) / 2 - S * 0.03, x * S, y * S)
  }
}

/** Corpo do dragão: cabeça com chifres à esquerda, pescoço em arco, cauda longa à direita. */
export function dragonBodyPath(g: CanvasRenderingContext2D, S: number): void {
  const W = S * 0.075
  const at = (u: number, o: Pt): void => {
    o.x = S * (-0.62 + u * 1.5)
    o.y = S * (-0.18 * Math.cos(u * Math.PI * 1.6) + 0.12 * u)
  }
  const half = (u: number): number => {
    if (u < 0.05) return W * (0.5 + 10 * u)
    if (u < 0.25) return W * (0.55 + 0.25 * Math.sin(((u - 0.05) / 0.2) * Math.PI))
    if (u < 0.42) return W * (0.55 + 0.9 * Math.sin(((u - 0.25) / 0.17) * Math.PI * 0.5))
    return W * 1.45 * Math.max(0.03, 1 - (u - 0.42) / 0.58) ** 1.2
  }
  g.beginPath()
  serpent(g, at, half, 110)
  spines(g, at, half, 0.08, 0.9, 18, 0.9)
  const p = { x: 0, y: 0 }
  at(0.015, p)
  g.moveTo(p.x + W * 0.2, p.y - W * 0.4)
  g.lineTo(p.x + S * 0.1, p.y - S * 0.13)
  g.lineTo(p.x + W * 0.9, p.y - W * 0.1)
  g.closePath()
  // Ponta da cauda em lança.
  at(1, p)
  g.moveTo(p.x - W * 0.6, p.y)
  g.lineTo(p.x + W * 1.4, p.y - W * 1.4)
  g.lineTo(p.x + W * 0.4, p.y + W * 0.8)
  g.closePath()
}

/** O colosso de cristal, de frente, da cintura para cima (altura H, centro no peito). */
export function colossusPath(g: CanvasRenderingContext2D, H: number): void {
  const u = H / 10
  g.beginPath()
  // Tronco largo, ombros altos e cintura estreita, em arestas de cristal.
  g.moveTo(-1.6 * u, 5 * u)
  g.lineTo(-1.9 * u, 1.2 * u)
  g.lineTo(-3.4 * u, -1.1 * u)
  g.lineTo(-3.0 * u, -2.6 * u)
  g.lineTo(-1.2 * u, -3.0 * u)
  g.lineTo(-0.7 * u, -3.4 * u)
  g.lineTo(0.7 * u, -3.4 * u)
  g.lineTo(1.2 * u, -3.0 * u)
  g.lineTo(3.0 * u, -2.6 * u)
  g.lineTo(3.4 * u, -1.1 * u)
  g.lineTo(1.9 * u, 1.2 * u)
  g.lineTo(1.6 * u, 5 * u)
  g.closePath()
  // Cabeça angulosa.
  g.moveTo(-0.75 * u, -3.2 * u)
  g.lineTo(-0.9 * u, -4.4 * u)
  g.lineTo(-0.3 * u, -5.0 * u)
  g.lineTo(0.3 * u, -5.0 * u)
  g.lineTo(0.9 * u, -4.4 * u)
  g.lineTo(0.75 * u, -3.2 * u)
  g.closePath()
  for (const s of [-1, 1]) {
    // Braço pendurado com o punho fechado.
    g.moveTo(s * 2.9 * u, -2.4 * u)
    g.lineTo(s * 4.1 * u, -1.6 * u)
    g.lineTo(s * 4.4 * u, 1.4 * u)
    g.lineTo(s * 4.9 * u, 2.4 * u)
    g.lineTo(s * 4.6 * u, 3.6 * u)
    g.lineTo(s * 3.6 * u, 3.5 * u)
    g.lineTo(s * 3.4 * u, 2.2 * u)
    g.lineTo(s * 3.1 * u, -0.6 * u)
    g.closePath()
    // Cristais saindo dos ombros (o maior para cima e para fora).
    const spikes = [
      [2.2, -2.9, 2.0, -5.6],
      [2.8, -2.7, 3.6, -5.0],
      [3.2, -2.2, 4.6, -3.6],
      [1.6, -3.0, 1.2, -4.7]
    ]
    for (const [bx, by, tx, ty] of spikes) {
      g.moveTo(s * (bx - 0.35) * u, by * u)
      g.lineTo(s * tx * u, ty * u)
      g.lineTo(s * (bx + 0.35) * u, (by + 0.2) * u)
      g.closePath()
    }
  }
}

/** A fênix de asas abertas para cima e cauda longa em plumas (envergadura 2S). */
export function phoenixPath(g: CanvasRenderingContext2D, S: number): void {
  g.beginPath()
  for (const s of [-1, 1]) {
    g.moveTo(0, -S * 0.05)
    g.quadraticCurveTo(s * S * 0.4, -S * 0.5, s * S * 1.0, -S * 0.75)
    for (let i = 0; i < 5; i++) {
      const x = s * S * (0.95 - i * 0.17)
      const y = -S * (0.62 - i * 0.16)
      g.lineTo(x, y)
      g.lineTo(x - s * S * 0.06, y + S * 0.12)
    }
    g.quadraticCurveTo(s * S * 0.2, S * 0.05, 0, S * 0.1)
    g.closePath()
    // Plumas da cauda.
    g.moveTo(s * S * 0.04, S * 0.08)
    g.quadraticCurveTo(s * S * 0.35, S * 0.6, s * S * 0.18, S * 1.15)
    g.quadraticCurveTo(s * S * 0.12, S * 0.6, 0, S * 0.12)
    g.closePath()
  }
  // Corpo e cabeça com crista.
  g.moveTo(0, -S * 0.32)
  g.quadraticCurveTo(S * 0.1, -S * 0.1, 0, S * 0.3)
  g.quadraticCurveTo(-S * 0.1, -S * 0.1, 0, -S * 0.32)
  g.moveTo(-S * 0.03, -S * 0.3)
  g.lineTo(S * 0.02, -S * 0.5)
  g.lineTo(S * 0.05, -S * 0.3)
  g.closePath()
}
