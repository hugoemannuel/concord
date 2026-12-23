// Fogos de artifício das festas: o foguete sobe, estoura e as faíscas caem.
// Só matemática e desenho num contexto 2D; quem marca a hora é o roteiro.

import { between, clamp01, pick, type CenaCtx, type Rand } from './types'

/**
 * peonia: bola cheia; anel: um círculo; salgueiro: dourado, cai devagar;
 * palmeira: poucos braços grossos; estrela: desenha uma estrela de 5 pontas.
 */
export type BurstKind = 'peonia' | 'anel' | 'salgueiro' | 'palmeira' | 'estrela'

export interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  size: number
  color: string
  drag: number
  gravity: number
  /** Comprimento do risco, em segundos de voo. */
  tail: number
  twinkle: boolean
}

interface Rocket {
  x0: number
  y0: number
  x1: number
  y1: number
  age: number
  life: number
  kind: BurstKind
  colors: readonly string[]
  size: number
}

interface Glow {
  x: number
  y: number
  r: number
  age: number
  life: number
  color: string
}

export interface Sky {
  w: number
  h: number
  /** Tamanho relativo da janela (1 = 1280x800): tudo escala por ele. */
  unit: number
  sparks: Spark[]
  rockets: Rocket[]
  glows: Glow[]
  maxSparks: number
  /** Estourou em x (0 a 1 da largura): para o som. */
  onBurst?: (x: number) => void
}

export interface Launch {
  /** Onde estoura, em px. */
  x: number
  y: number
  kind: BurstKind
  colors: readonly string[]
  /** Tamanho do estouro (1 = normal). */
  size?: number
  /** De onde sobe; sem isto, de baixo, perto do x. */
  fromX?: number
}

const TAU = Math.PI * 2
/** Raio do estouro ≈ SPEED / DRAG, em px com unit 1. */
const SPEED = 330
const DRAG = 1.75
const GRAVITY = 62
const WHITE = '#fff6dc'

export const unitOf = (w: number, h: number): number =>
  Math.max(0.45, Math.sqrt((w * h) / (1280 * 800)))

export function createSky(w: number, h: number, maxSparks = 2200): Sky {
  return { w, h, unit: unitOf(w, h), sparks: [], rockets: [], glows: [], maxSparks }
}

export function resizeSky(s: Sky, w: number, h: number): void {
  s.w = w
  s.h = h
  s.unit = unitOf(w, h)
}

/** Põe uma faísca em cena; com o céu cheio, a nova fica de fora. */
export function addSpark(s: Sky, spark: Spark): void {
  if (s.sparks.length < s.maxSparks) s.sparks.push(spark)
}

export function launch(s: Sky, l: Launch, rand: Rand): void {
  const y0 = s.h * 0.97
  s.rockets.push({
    x0: l.fromX ?? l.x + between(-0.05, 0.05, rand()) * s.w,
    y0,
    x1: l.x,
    y1: l.y,
    age: 0,
    life: between(0.85, 1.15, rand()) * Math.max(0.6, (y0 - l.y) / (s.h * 0.75)),
    kind: l.kind,
    colors: l.colors,
    size: l.size ?? 1
  })
}

/** As direções (com a força de cada uma, 0 a 1) das faíscas de um estouro. */
export function burstVectors(kind: BurstKind, rand: Rand): { x: number; y: number }[] {
  if (kind === 'estrela') return starOutline(90)
  const count = { peonia: 150, anel: 64, salgueiro: 120, palmeira: 18 }[kind]
  const turn = rand() * TAU
  return Array.from({ length: count }, (_, i) => {
    if (kind === 'anel') {
      const a = turn + (i / count) * TAU
      return { x: Math.cos(a), y: Math.sin(a) * 0.86 }
    }
    if (kind === 'palmeira') {
      const a = turn + (i / count) * TAU
      const f = between(0.82, 1.05, rand())
      return { x: Math.cos(a) * f, y: Math.sin(a) * f }
    }
    // Bola: pontos de uma esfera vistos de frente (mais cheios na borda).
    const z = between(-1, 1, rand())
    const a = rand() * TAU
    const f = Math.sqrt(1 - z * z) * between(0.86, 1.04, rand())
    return { x: Math.cos(a) * f, y: Math.sin(a) * f }
  })
}

/** Pontos ao longo do contorno de uma estrela de 5 pontas, de raio 1. */
export function starOutline(count: number): { x: number; y: number }[] {
  const corner = (i: number): { x: number; y: number } => {
    const r = i % 2 === 0 ? 1.12 : 0.46
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    return { x: Math.cos(a) * r, y: Math.sin(a) * r }
  }
  return Array.from({ length: count }, (_, i) => {
    const at = (i / count) * 10
    const from = corner(Math.floor(at))
    const to = corner(Math.floor(at) + 1)
    const f = at % 1
    return { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f }
  })
}

const LOOK: Record<
  BurstKind,
  {
    life: [number, number]
    size: number
    tail: number
    gravity: number
    drag: number
    speed: number
  }
> = {
  peonia: { life: [1.2, 2.2], size: 2.1, tail: 0.16, gravity: 1, drag: 1, speed: 1 },
  anel: { life: [1.1, 1.6], size: 2.4, tail: 0.13, gravity: 0.9, drag: 1, speed: 0.95 },
  salgueiro: { life: [2.4, 3.9], size: 1.7, tail: 0.42, gravity: 1.3, drag: 1.15, speed: 1.08 },
  palmeira: { life: [1.7, 2.4], size: 3.4, tail: 0.36, gravity: 1.6, drag: 0.95, speed: 1.05 },
  estrela: { life: [1.5, 2], size: 2.6, tail: 0.05, gravity: 0.5, drag: 1.25, speed: 0.9 }
}

/** Faíscas de três grossuras: o estouro não parece feito de peças iguais. */
const GRAIN = [0.6, 0.85, 1.2] as const

export function burst(
  s: Sky,
  x: number,
  y: number,
  kind: BurstKind,
  colors: readonly string[],
  size: number,
  rand: Rand
): void {
  const look = LOOK[kind]
  const main = pick(colors, rand())
  const tip = pick(colors, rand())
  const speed = SPEED * s.unit * size * look.speed
  for (const v of burstVectors(kind, rand)) {
    addSpark(s, {
      x,
      y,
      vx: v.x * speed,
      vy: v.y * speed,
      age: 0,
      life: between(look.life[0], look.life[1], rand()),
      size: look.size * s.unit * pick(GRAIN, rand()),
      color: kind === 'peonia' && rand() < 0.3 ? tip : main,
      drag: DRAG * look.drag,
      gravity: GRAVITY * s.unit * look.gravity,
      tail: look.tail * between(0.65, 1.2, rand()),
      twinkle: kind === 'salgueiro' || rand() < 0.35
    })
  }
  s.glows.push({ x, y, r: 260 * s.unit * size, age: 0, life: 0.7, color: main })
  s.onBurst?.(x / s.w)
}

function stepRockets(s: Sky, dt: number, rand: Rand): void {
  const done: Rocket[] = []
  for (const r of s.rockets) {
    r.age += dt
    const { x, y } = rocketAt(r)
    if (r.age >= r.life) done.push(r)
    else trail(s, x, y, rand)
  }
  if (done.length === 0) return
  s.rockets = s.rockets.filter((r) => r.age < r.life)
  for (const r of done) burst(s, r.x1, r.y1, r.kind, r.colors, r.size, rand)
}

/** Sobe freando: rápido no começo, quase parado na hora de estourar. */
function rocketAt(r: Rocket): { x: number; y: number } {
  const p = clamp01(r.age / r.life)
  const up = 1 - (1 - p) ** 2
  return { x: r.x0 + (r.x1 - r.x0) * up, y: r.y0 + (r.y1 - r.y0) * up }
}

function trail(s: Sky, x: number, y: number, rand: Rand): void {
  addSpark(s, {
    x: x + between(-1.5, 1.5, rand()) * s.unit,
    y,
    vx: between(-14, 14, rand()) * s.unit,
    vy: between(20, 70, rand()) * s.unit,
    age: 0,
    life: between(0.25, 0.6, rand()),
    size: 1.5 * s.unit,
    color: '#ffd98a',
    drag: 2,
    gravity: GRAVITY * s.unit,
    tail: 0.05,
    twinkle: false
  })
}

function stepSpark(p: Spark, dt: number): void {
  p.age += dt
  const slow = Math.exp(-p.drag * dt)
  p.vx *= slow
  p.vy = p.vy * slow + p.gravity * dt
  p.x += p.vx * dt
  p.y += p.vy * dt
}

export function stepSky(s: Sky, dt: number, rand: Rand): void {
  stepRockets(s, dt, rand)
  for (const p of s.sparks) stepSpark(p, dt)
  s.sparks = s.sparks.filter((p) => p.age < p.life)
  for (const g of s.glows) g.age += dt
  s.glows = s.glows.filter((g) => g.age < g.life)
}

const LEVELS = 6

/** O brilho da faísca agora (0 a 1): apaga no fim e, se cintila, pisca perto dele. */
export function sparkAlpha(p: Spark): number {
  const left = 1 - p.age / p.life
  const fade = Math.min(1, left * 1.7)
  if (!p.twinkle || left > 0.55) return fade
  return fade * (0.35 + 0.65 * Math.abs(Math.sin(p.age * 34 + p.life * 91)))
}

/** Junta as faíscas de mesma cor, brilho e grossura num traço só: muito menos chamadas por quadro. */
function groups(sparks: readonly Spark[]): Map<string, Spark[]> {
  const out = new Map<string, Spark[]>()
  for (const p of sparks) {
    const level = Math.ceil(sparkAlpha(p) * LEVELS)
    if (level <= 0) continue
    const color = p.age < p.life * 0.08 ? WHITE : p.color
    const key = `${color}|${level}|${p.size.toFixed(1)}`
    const list = out.get(key)
    if (list) list.push(p)
    else out.set(key, [p])
  }
  return out
}

/** O brilho em volta: o mesmo risco, cada vez mais fino e forte, até o miolo. */
// No desktop são quatro passadas; aqui duas bastam e cada uma cruza a ponte nativa.
const PASSES = [
  { width: 4, alpha: 0.16 },
  { width: 1, alpha: 1 }
] as const

export function drawSparks(ctx: CenaCtx, sparks: readonly Spark[]): void {
  ctx.lineCap = 'round'
  for (const [key, list] of groups(sparks)) {
    const [color, level, size] = key.split('|')
    const alpha = Number(level) / LEVELS
    ctx.strokeStyle = color
    ctx.beginPath()
    for (const p of list) {
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(p.x - p.vx * p.tail, p.y - p.vy * p.tail - 0.1)
    }
    for (const pass of PASSES) {
      ctx.globalAlpha = alpha * pass.alpha
      ctx.lineWidth = Number(size) * pass.width
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}

/** #rrggbb com transparência, para o miolo do clarão. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

function drawGlows(ctx: CenaCtx, s: Sky): void {
  for (const g of s.glows) {
    const left = 1 - g.age / g.life
    const paint = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r)
    paint.addColorStop(0, withAlpha(g.color, 0.34 * left * left))
    paint.addColorStop(1, withAlpha(g.color, 0))
    ctx.fillStyle = paint
    ctx.fillRect(g.x - g.r, g.y - g.r, g.r * 2, g.r * 2)
  }
}

export function drawSky(ctx: CenaCtx, s: Sky): void {
  ctx.globalCompositeOperation = 'lighter'
  drawGlows(ctx, s)
  drawSparks(ctx, s.sparks)
  ctx.globalCompositeOperation = 'source-over'
}
