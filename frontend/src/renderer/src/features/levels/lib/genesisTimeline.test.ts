import { describe, expect, it } from 'vitest'
import { bake, bakeTarget, baked, bakeUntil, makeBakery, task, BAKE_BY } from './genesisBake'
import { FIGURES } from './genesisFigures'
import { glyphPath, glyphStars, GLYPH, indexAt, pointAt } from './genesisGlyphs'
import type { Tex } from './genesisNoise'
import { fbm, makeNoise, ridged } from './genesisNoise'
import {
  BANG_MS,
  CANVAS_IMPACTS,
  COMET_FROM,
  DIVE_TO,
  ECLIPSE_FROM,
  ECLIPSE_TO,
  fadeAt,
  FIGURE_AT,
  FIGURE_SPAN,
  FLASH_MS,
  flashOf,
  frontAt,
  FRONT_TO,
  GALAXY_FROM,
  genesisCounts,
  GENESIS_MS,
  GENESIS_TITLE_MS,
  moonAt,
  NOVA_FROM,
  novaTimes,
  quake,
  RAIN_FROM,
  SKY_FROM,
  TOTALITY_MS,
  TURN_AT,
  voidGlow,
  VOID_PULSES,
  WRITE_FROM,
  writeAt,
  WRITE_TO
} from './genesisTimeline'
import { rng } from './sceneKit'

describe('ritmo do marco 90 (Gênese)', () => {
  it('os atos vêm na ordem do roteiro, sem buraco parado entre eles', () => {
    const starts = [
      0,
      BANG_MS,
      GALAXY_FROM,
      SKY_FROM,
      ECLIPSE_FROM,
      COMET_FROM,
      NOVA_FROM,
      RAIN_FROM
    ]
    const ends = [
      BANG_MS,
      FRONT_TO,
      DIVE_TO,
      ECLIPSE_FROM + 100,
      ECLIPSE_TO,
      WRITE_TO,
      FLASH_MS,
      GENESIS_MS
    ]
    for (let i = 1; i < starts.length; i++) {
      expect(starts[i], `ato ${i}`).toBeGreaterThan(starts[i - 1])
      // O próximo ato começa antes de o anterior acabar (ou até 400 ms depois).
      expect(starts[i] - ends[i - 1], `ato ${i}`).toBeLessThanOrEqual(400)
    }
    expect(GENESIS_MS).toBe(6400)
    expect(GENESIS_TITLE_MS).toBe(WRITE_FROM)
    expect(GENESIS_MS - GENESIS_TITLE_MS).toBeGreaterThan(2000)
  })

  it('quatro impactos: o Big Bang treme o overlay, os outros três tremem o canvas, o último é o maior', () => {
    expect(CANVAS_IMPACTS.map((q) => q.at)).toEqual([TURN_AT, TOTALITY_MS, FLASH_MS])
    const amps = CANVAS_IMPACTS.map((q) => q.amp)
    expect(Math.max(...amps)).toBe(CANVAS_IMPACTS[2].amp)
    const out = { x: 0, y: 0 }
    expect(quake(BANG_MS + 50, out)).toEqual({ x: 0, y: 0 })
    for (const q of CANVAS_IMPACTS) {
      const o = quake(q.at + 30, out)
      expect(o, String(q.at)).toBe(out)
      expect(Math.hypot(o.x, o.y), String(q.at)).toBeGreaterThan(0.5)
      expect(Math.hypot(quake(q.at - 1, out).x, out.y)).toBe(0)
      expect(Math.hypot(quake(q.at + q.ms + 1, out).x, out.y)).toBe(0)
    }
  })

  it('no nada o ponto pulsa cada vez mais forte e some na explosão', () => {
    const peaks = VOID_PULSES.map((p) => voidGlow(p + 25))
    expect(peaks[1]).toBeGreaterThan(peaks[0])
    expect(peaks[2]).toBeGreaterThan(peaks[1])
    expect(voidGlow(VOID_PULSES[0] - 5)).toBeLessThan(peaks[0])
    expect(voidGlow(BANG_MS)).toBe(0)
  })

  it('a frente de luz nasce no Big Bang e passa dos cantos', () => {
    expect(frontAt(BANG_MS - 1)).toBe(0)
    let last = 0
    for (let t = BANG_MS; t <= FRONT_TO; t += 25) {
      expect(frontAt(t)).toBeGreaterThanOrEqual(last)
      last = frontAt(t)
    }
    expect(frontAt(FRONT_TO)).toBeCloseTo(1, 5)
  })

  it('clarão: total por dois quadros e some depois', () => {
    expect(flashOf(FLASH_MS - 1, FLASH_MS)).toBe(0)
    expect(flashOf(FLASH_MS + 20, FLASH_MS)).toBe(1)
    expect(flashOf(FLASH_MS + 100, FLASH_MS)).toBeLessThan(1)
    expect(flashOf(FLASH_MS + 400, FLASH_MS)).toBe(0)
  })

  it('a lua cobre o sol exatamente na totalidade e sai do outro lado', () => {
    expect(moonAt(ECLIPSE_FROM)).toBe(-1)
    expect(moonAt(TOTALITY_MS)).toBe(0)
    expect(moonAt(TOTALITY_MS + 100)).toBe(0)
    expect(moonAt(ECLIPSE_TO + 200)).toBe(1)
  })

  it('o cometa escreve o número do começo ao fim, sem voltar', () => {
    expect(writeAt(WRITE_FROM - 1)).toBe(0)
    let last = 0
    for (let t = WRITE_FROM; t <= WRITE_TO; t += 20) {
      expect(writeAt(t)).toBeGreaterThanOrEqual(last)
      last = writeAt(t)
    }
    expect(writeAt(WRITE_TO)).toBeCloseTo(1, 5)
  })

  it('as constelações acendem uma depois da outra e fecham antes do impacto 2', () => {
    for (let i = 1; i < FIGURE_AT.length; i++)
      expect(FIGURE_AT[i]).toBeGreaterThan(FIGURE_AT[i - 1])
    expect(FIGURE_AT[FIGURE_AT.length - 1] + FIGURE_SPAN).toBeLessThan(TURN_AT)
  })

  it('supernovas em cadeia: cada vez mais rápidas e todas antes do clarão', () => {
    const at = novaTimes(8)
    expect(at[0]).toBe(NOVA_FROM)
    for (let i = 2; i < at.length; i++) {
      expect(at[i]).toBeGreaterThan(at[i - 1])
      expect(at[i] - at[i - 1]).toBeLessThanOrEqual(at[i - 1] - at[i - 2])
    }
    expect(at[at.length - 1]).toBeLessThan(FLASH_MS)
    expect(novaTimes(1)).toEqual([NOVA_FROM])
  })

  it('o fim apaga tudo e as partículas somam o orçamento', () => {
    expect(fadeAt(5900)).toBe(1)
    expect(fadeAt(GENESIS_MS)).toBe(0)
    for (const b of [0, 1, 7, 40, 76, 80, 90]) {
      const c = genesisCounts(b)
      const sum = c.sparks + c.flyby + c.dust + c.nova + c.rain
      expect(sum, String(b)).toBe(b)
      for (const v of Object.values(c)) expect(v).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('algarismos de um traço (o número do cometa)', () => {
  it('todos os algarismos têm traço dentro da caixa', () => {
    const font = 200
    for (const d of '0123456789') {
      const p = glyphPath(d, font)
      expect(p.total, d).toBeGreaterThan(font * 0.5)
      for (let i = 0; i < p.pts.length; i += 2) {
        expect(Math.abs(p.pts[i]), d).toBeLessThanOrEqual((GLYPH.width * font) / 2 + 1)
        expect(Math.abs(p.pts[i + 1]), d).toBeLessThanOrEqual((GLYPH.height * font) / 2 + 1)
      }
    }
  })

  it('o caminho do "90" tem salto entre os algarismos e anda pelo comprimento', () => {
    const p = glyphPath('90', 200)
    expect(Array.from(p.pen).filter((v) => v === 0)).toHaveLength(2)
    const a = { x: 0, y: 0 }
    pointAt(p, 0, a)
    expect([a.x, a.y]).toEqual([p.pts[0], p.pts[1]])
    pointAt(p, p.total, a)
    expect(a.x).toBeCloseTo(p.pts[p.pts.length - 2], 3)
    expect(indexAt(p, -5)).toBe(0)
    expect(indexAt(p, p.total + 5)).toBe(p.pen.length - 1)
    // Centralizado: o 9 à esquerda e o 0 à direita do centro.
    expect(Math.min(...Array.from(p.pts).filter((_, i) => i % 2 === 0))).toBeLessThan(0)
    expect(Math.max(...Array.from(p.pts).filter((_, i) => i % 2 === 0))).toBeGreaterThan(0)
  })

  it('estrelas ao longo do traço com espaço parecido, começando em cada traço', () => {
    const p = glyphPath('90', 200)
    const stars = glyphStars(p, 21)
    expect(stars.length).toBeGreaterThan(20)
    for (let i = 1; i < stars.length; i++) expect(stars[i]).toBeGreaterThan(stars[i - 1])
    expect(glyphPath('', 200).total).toBe(0)
    const none = { x: 1, y: 1 }
    pointAt(glyphPath('', 200), 10, none)
    expect(none).toEqual({ x: 0, y: 0 })
  })
})

describe('peças puras do marco 90', () => {
  it('as figuras só ligam estrelas que existem e ficam na caixa', () => {
    expect(FIGURES.map((f) => f.key)).toEqual([
      'leviathan',
      'colossus',
      'dragon',
      'diamond',
      'ring'
    ])
    for (const f of FIGURES) {
      for (const [a, b] of f.edges) {
        expect(f.stars[a], f.key).toBeDefined()
        expect(f.stars[b], f.key).toBeDefined()
      }
      for (const [x, y, m] of f.stars) {
        expect(Math.abs(x)).toBeLessThanOrEqual(1)
        expect(Math.abs(y)).toBeLessThanOrEqual(1)
        expect(m).toBeGreaterThan(0)
      }
    }
  })

  it('o ruído é repetível pela semente e fica entre 0 e 1', () => {
    const a = makeNoise(rng(3))
    const b = makeNoise(rng(3))
    for (let i = 0; i < 50; i++) {
      const x = i * 0.37
      const y = i * 0.91
      expect(a(x, y)).toBe(b(x, y))
      expect(fbm(a, x, y, 4)).toBeGreaterThanOrEqual(0)
      expect(fbm(a, x, y, 4)).toBeLessThanOrEqual(1)
      expect(ridged(a, x, y, 3)).toBeLessThanOrEqual(1)
    }
  })

  it('o forno termina tudo até o fim do "nada", linha por linha, e fecha cada textura uma vez', () => {
    const puts: number[] = []
    const tex = (h: number): Tex =>
      ({
        w: 2,
        h,
        canvas: {},
        g: {
          createImageData: (w: number, hh: number) => ({ data: new Uint8ClampedArray(w * hh * 4) }),
          putImageData: () => puts.push(h)
        }
      }) as unknown as Tex
    const bakery = makeBakery()
    const rows: number[] = []
    bake(bakery, tex(10), (y) => rows.push(y))
    let painted = 0
    task(bakery, 10, () => painted++)
    bake(bakery, null, () => rows.push(-1))
    expect(bakery.rows).toBe(20)
    bakeUntil(bakery, bakeTarget(0))
    expect(rows).toEqual([])
    bakeUntil(bakery, bakeTarget(BAKE_BY / 4))
    expect(rows).toEqual([0, 1, 2, 3, 4])
    expect(puts).toEqual([])
    bakeUntil(bakery, bakeTarget(BAKE_BY))
    expect(rows).toHaveLength(10)
    expect(puts).toEqual([10])
    expect(painted).toBe(1)
    expect(baked(bakery)).toBe(true)
    bakeUntil(bakery, 1)
    expect(puts).toEqual([10])
    expect(BAKE_BY).toBeLessThan(BANG_MS)
  })
})
