import { hexA } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'
import { DEEP, EMBER, INDIGO, ORANGE, PALE } from './voidArt'
import type { VoidStage } from './voidStage'

/**
 * Peças do buraco de minhoca do marco 80, montadas uma vez: as paredes de
 * luz dobrada (textura de nuvens em faixas que giram, pintada em baixa
 * resolução: é macia, aguenta crescer), os riscos, os arcos partidos, as
 * costelas e as placas da malha, o fundo e a onda dos pulsos de cor invertida.
 */

export const WALLS = 170
export const RINGS = 12
export const RIBS = 7
export const PANELS = 18
export const WALL_COLORS = [
  '#ffffff',
  PALE,
  INDIGO,
  ORANGE,
  '#fde7c4',
  PALE,
  '#c7d2fe',
  EMBER
] as const
const FOG_COLORS = [DEEP, INDIGO, '#4c1d95', DEEP, '#5b21b6', INDIGO, EMBER, PALE] as const

export interface Tunnel {
  /** Riscos da parede: ângulo, fase, comprimento, raio relativo, largura, cor. */
  wa: Float32Array
  wz: Float32Array
  wl: Float32Array
  wr: Float32Array
  ww: Float32Array
  wc: Uint8Array
  /** Arcos partidos, costelas e placas: ângulo de começo e tamanho. */
  arcA: Float32Array
  arcL: Float32Array
  ribA: Float32Array
  ribL: Float32Array
  panA: Float32Array
  panZ: Float32Array
  /** Duas texturas de parede (pilhas de zoom diferentes). */
  fogA: Sprite
  fogB: Sprite
  back: CanvasGradient
  /** Anel de raio 1 laranja que, em 'difference', inverte as cores por onde passa. */
  invert: CanvasGradient
}

/** Nuvens em faixas tangentes (a luz enrolada na parede), com veios escuros. */
function paintFog(g: CanvasRenderingContext2D, R: number, r: () => number): void {
  if ('filter' in g) g.filter = `blur(${Math.max(1, R * 0.012)}px)`
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 260; i++) {
    const rad = R * (0.07 + r() ** 0.7 * 0.93)
    const a = r() * Math.PI * 2
    g.globalAlpha = 0.05 + r() ** 2 * 0.3
    g.fillStyle = FOG_COLORS[Math.floor(r() * FOG_COLORS.length)]
    g.beginPath()
    g.ellipse(
      Math.cos(a) * rad,
      Math.sin(a) * rad,
      rad * (0.12 + r() * 0.35),
      rad * (0.02 + r() * 0.07),
      a + Math.PI / 2,
      0,
      Math.PI * 2
    )
    g.fill()
  }
  g.globalCompositeOperation = 'source-over'
  g.fillStyle = '#05030f'
  for (let i = 0; i < 70; i++) {
    const rad = R * (0.12 + r() * 0.88)
    const a = r() * Math.PI * 2
    g.globalAlpha = 0.15 + r() * 0.35
    g.beginPath()
    g.ellipse(
      Math.cos(a) * rad,
      Math.sin(a) * rad,
      rad * (0.1 + r() * 0.3),
      rad * 0.015,
      a + Math.PI / 2,
      0,
      Math.PI * 2
    )
    g.fill()
  }
  g.globalAlpha = 1
  if ('filter' in g) g.filter = 'none'
}

export function makeTunnel(st: VoidStage, r: () => number, c0: CanvasRenderingContext2D): Tunnel {
  const f = (n: number): Float32Array => new Float32Array(n)
  const R = st.reach
  const tn: Tunnel = {
    wa: f(WALLS),
    wz: f(WALLS),
    wl: f(WALLS),
    wr: f(WALLS),
    ww: f(WALLS),
    wc: new Uint8Array(WALLS),
    arcA: f(RINGS),
    arcL: f(RINGS),
    ribA: f(RIBS),
    ribL: f(RIBS),
    panA: f(PANELS),
    panZ: f(PANELS),
    fogA: makeSprite(-R, -R, R * 2, R * 2, 0.3, (g) => paintFog(g, R, r)),
    fogB: makeSprite(-R, -R, R * 2, R * 2, 0.3, (g) => paintFog(g, R, r)),
    back: c0.createRadialGradient(0, 0, 0, 0, 0, R),
    invert: c0.createRadialGradient(0, 0, 0, 0, 0, 1)
  }
  for (let i = 0; i < WALLS; i++) {
    tn.wa[i] = r() * Math.PI * 2
    tn.wz[i] = r()
    tn.wl[i] = 0.3 + r() ** 2 * 2.2
    tn.wr[i] = 0.75 + r() * 0.5
    tn.ww[i] = (0.4 + r() ** 2 * 3.2) * st.unit
    tn.wc[i] = Math.floor(r() * WALL_COLORS.length)
  }
  for (let i = 0; i < RINGS; i++) {
    tn.arcA[i] = r() * Math.PI * 2
    tn.arcL[i] = Math.PI * (0.45 + r() * 0.95)
  }
  for (let i = 0; i < RIBS; i++) {
    tn.ribA[i] = r() * Math.PI * 2
    tn.ribL[i] = Math.PI * (0.35 + r() * 0.6)
  }
  for (let i = 0; i < PANELS; i++) {
    tn.panA[i] = (Math.floor(r() * 16) / 16) * Math.PI * 2
    tn.panZ[i] = r()
  }
  const stops = [
    0,
    '#ffffff',
    0.03,
    '#c7d2fe',
    0.1,
    '#0c0826',
    0.4,
    '#1a1150',
    0.75,
    '#130d3d',
    1,
    '#0b0826'
  ] as const
  for (let i = 0; i < stops.length; i += 2)
    tn.back.addColorStop(stops[i] as number, stops[i + 1] as string)
  // Um anel (não um disco): a inversão passa como uma onda e sai da tela.
  tn.invert.addColorStop(0, hexA('#ff8c3c', 0))
  tn.invert.addColorStop(0.45, hexA('#ff8c3c', 0))
  tn.invert.addColorStop(0.7, hexA('#ff8c3c', 1))
  tn.invert.addColorStop(0.88, hexA('#ff8c3c', 1))
  tn.invert.addColorStop(1, hexA('#ff8c3c', 0))
  return tn
}
