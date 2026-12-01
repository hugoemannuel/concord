import { hexA } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'
import { HOT, ORANGE } from './voidArt'

/**
 * Planeta e lua do marco 80, pré-desenhados. Cada peça é pintada já girada
 * para o buraco (o eixo +x da peça aponta para ele): a cena só estica a peça
 * nesse eixo (espaguetificação). A luz laranja do disco vem numa peça à parte.
 */

export interface BodyArt {
  body: Sprite
  /** O lado virado para o disco, aceso de laranja. */
  rim: Sprite
  r: number
}

/** Mancha de contorno irregular (continente, cratera). */
function blob(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rad: number,
  r: () => number
): void {
  g.beginPath()
  const n = 14
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    const k = rad * (0.7 + r() * 0.5)
    if (i === 0) g.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k)
    else g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k)
  }
  g.closePath()
  g.fill()
}

/** Sombra da noite (luz das estrelas vindo de cima e da esquerda) e escurecimento da borda. */
function shade(g: CanvasRenderingContext2D, R: number): void {
  const night = g.createLinearGradient(-R * 0.6, -R * 0.7, R * 0.75, R * 0.85)
  night.addColorStop(0, 'rgba(0,0,0,0)')
  night.addColorStop(0.55, 'rgba(2,3,14,.55)')
  night.addColorStop(1, 'rgba(2,3,14,.93)')
  g.fillStyle = night
  g.fillRect(-R, -R, R * 2, R * 2)
  const limb = g.createRadialGradient(0, 0, R * 0.6, 0, 0, R)
  limb.addColorStop(0, 'rgba(0,0,8,0)')
  limb.addColorStop(1, 'rgba(0,0,8,.55)')
  g.fillStyle = limb
  g.fillRect(-R, -R, R * 2, R * 2)
}

/** Desfoca o que vier depois, se o navegador souber (só na montagem). */
function soften(g: CanvasRenderingContext2D, px: number): void {
  if ('filter' in g) g.filter = px > 0 ? `blur(${px}px)` : 'none'
}

function paintPlanet(g: CanvasRenderingContext2D, R: number, r: () => number): void {
  const air = g.createRadialGradient(0, 0, R * 0.94, 0, 0, R * 1.14)
  air.addColorStop(0, hexA('#8fb6ff', 0.6))
  air.addColorStop(1, hexA('#8fb6ff', 0))
  g.fillStyle = air
  g.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4)
  g.save()
  g.beginPath()
  g.arc(0, 0, R, 0, Math.PI * 2)
  g.clip()
  const sea = g.createRadialGradient(-R * 0.35, -R * 0.4, 0, -R * 0.2, -R * 0.2, R * 1.5)
  sea.addColorStop(0, '#3f78e8')
  sea.addColorStop(0.45, '#163fa8')
  sea.addColorStop(1, '#081236')
  g.fillStyle = sea
  g.fillRect(-R, -R, R * 2, R * 2)
  soften(g, R * 0.02)
  for (let i = 0; i < 9; i++) {
    const x = (r() - 0.5) * 1.7 * R
    const y = (r() - 0.5) * 1.7 * R
    const k = R * (0.1 + r() * 0.24)
    g.fillStyle = 'rgba(30,92,78,.8)'
    blob(g, x, y, k, r)
    g.fillStyle = 'rgba(120,104,72,.55)'
    blob(g, x + k * 0.2, y - k * 0.1, k * 0.55, r)
  }
  // Nuvens: faixas finas curvas, mais densas perto do equador, e redemoinhos.
  soften(g, R * 0.012)
  g.lineCap = 'round'
  // Nuvens em faixas de latitude: arcos de elipse que curvam com a esfera.
  for (let i = 0; i < 90; i++) {
    const lat = (r() - 0.5) * 2.6
    const y = Math.sin(lat) * R
    const rx = Math.cos(lat) * R
    const a0 = Math.PI * (0.1 + r() * 0.8)
    g.strokeStyle = `rgba(236,243,255,${(0.12 + r() * 0.4).toFixed(2)})`
    g.lineWidth = R * (0.006 + r() ** 2 * 0.035)
    g.beginPath()
    g.ellipse(0, y - rx * 0.12, rx, rx * 0.12 + 0.01, 0, a0, a0 + 0.15 + r() * 0.6)
    g.stroke()
  }
  soften(g, 0)
  const spec = g.createRadialGradient(-R * 0.42, -R * 0.45, 0, -R * 0.42, -R * 0.45, R * 0.5)
  spec.addColorStop(0, 'rgba(255,255,255,.28)')
  spec.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = spec
  g.fillRect(-R, -R, R * 2, R * 2)
  shade(g, R)
  g.restore()
  // A borda iluminada da atmosfera.
  g.strokeStyle = hexA('#bcd4ff', 0.55)
  g.lineWidth = R * 0.025
  g.beginPath()
  g.arc(0, 0, R * 0.99, Math.PI * 0.95, Math.PI * 1.7)
  g.stroke()
}

function paintMoon(g: CanvasRenderingContext2D, R: number, r: () => number): void {
  g.save()
  g.beginPath()
  g.arc(0, 0, R, 0, Math.PI * 2)
  g.clip()
  const rock = g.createRadialGradient(-R * 0.4, -R * 0.4, 0, 0, 0, R * 1.3)
  rock.addColorStop(0, '#e5e7eb')
  rock.addColorStop(0.5, '#8b90a0')
  rock.addColorStop(1, '#2a2d3a')
  g.fillStyle = rock
  g.fillRect(-R, -R, R * 2, R * 2)
  for (let i = 0; i < 10; i++) {
    const x = (r() - 0.5) * 1.7 * R
    const y = (r() - 0.5) * 1.7 * R
    const k = R * (0.08 + r() * 0.2)
    g.fillStyle = 'rgba(40,42,56,.45)'
    blob(g, x, y, k, r)
    g.fillStyle = 'rgba(255,255,255,.18)'
    blob(g, x - k * 0.2, y - k * 0.25, k * 0.6, r)
  }
  shade(g, R)
  g.restore()
}

/** Luz do disco pegando o lado da peça virado para o buraco (eixo +x). */
function paintRim(g: CanvasRenderingContext2D, R: number): void {
  g.save()
  g.beginPath()
  g.arc(0, 0, R, 0, Math.PI * 2)
  g.clip()
  const lit = g.createRadialGradient(R * 2.1, 0, R * 1.08, R * 2.1, 0, R * 1.9)
  lit.addColorStop(0, hexA(HOT, 0.9))
  lit.addColorStop(0.3, hexA(ORANGE, 0.55))
  lit.addColorStop(1, hexA(ORANGE, 0))
  g.fillStyle = lit
  g.fillRect(-R, -R, R * 2, R * 2)
  g.restore()
}

/** Peça do corpo pintada no mundo e girada para o buraco (ângulo `toHole`). */
function bodySprites(
  R: number,
  toHole: number,
  paint: (g: CanvasRenderingContext2D, R: number, r: () => number) => void,
  r: () => number
): BodyArt {
  const pad = R * 1.2
  const body = makeSprite(-pad, -pad, pad * 2, pad * 2, 1, (g) => {
    g.rotate(-toHole)
    paint(g, R, r)
  })
  const rim = makeSprite(-pad, -pad, pad * 2, pad * 2, 1, (g) => paintRim(g, R))
  return { body, rim, r: R }
}

export function makePlanetArt(R: number, toHole: number, r: () => number): BodyArt {
  return bodySprites(R, toHole, paintPlanet, r)
}

export function makeMoonArt(R: number, toHole: number, r: () => number): BodyArt {
  return bodySprites(R, toHole, paintMoon, r)
}
