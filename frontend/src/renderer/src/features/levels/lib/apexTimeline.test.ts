import { describe, expect, it } from 'vitest'
import {
  APEX_MS,
  APEX_TITLE_MS,
  CANVAS_IMPACTS,
  CORONATION_MS,
  CROWN_LAND_MS,
  apexCounts,
  collapseAt,
  depthAt,
  fadeAt,
  flashOf,
  LETTER_AT,
  letterAt,
  passFlash,
  portalRadius,
  quake,
  SEAL_AT,
  sealAt,
  WORLD_AT,
  WORLD_FROM,
  WORLD_TO,
  worldSpan
} from './apexTimeline'

describe('linha do tempo da coroação (marco 100)', () => {
  it('dura cerca de 8 s e os atos vêm em ordem', () => {
    expect(APEX_MS).toBe(8000)
    expect(SEAL_AT[0]).toBeGreaterThan(0)
    expect(SEAL_AT[SEAL_AT.length - 1]).toBeLessThan(WORLD_FROM)
    expect(WORLD_TO).toBeLessThan(CORONATION_MS)
    expect(CROWN_LAND_MS).toBeGreaterThan(CORONATION_MS)
    expect(LETTER_AT[0]).toBeGreaterThanOrEqual(CROWN_LAND_MS)
    expect(APEX_TITLE_MS).toBeGreaterThan(LETTER_AT[LETTER_AT.length - 1])
    expect(APEX_TITLE_MS).toBeLessThan(APEX_MS - 1500)
  })

  it('nove selos, nove mundos e cada passagem mais rápida que a anterior', () => {
    expect(SEAL_AT).toHaveLength(9)
    expect(WORLD_AT).toHaveLength(9)
    expect(WORLD_AT[0]).toBe(WORLD_FROM)
    for (let i = 1; i < 9; i++) {
      expect(WORLD_AT[i]).toBeGreaterThan(WORLD_AT[i - 1])
      if (i < 8) expect(worldSpan(i)).toBeLessThan(worldSpan(i - 1))
    }
    expect(WORLD_AT[8] + worldSpan(8)).toBeCloseTo(WORLD_TO, 0)
  })

  it('a profundidade da câmera cresce sem voltar e acaba no último mundo', () => {
    let last = -Infinity
    for (let t = 0; t <= APEX_MS; t += 37) {
      const z = depthAt(t)
      expect(z).toBeGreaterThanOrEqual(last)
      last = z
    }
    expect(depthAt(WORLD_FROM - 1)).toBeLessThan(0)
    expect(depthAt(WORLD_AT[3] + 1)).toBeGreaterThanOrEqual(3)
    expect(depthAt(WORLD_TO + 100)).toBe(9)
  })

  it('o portal do próximo mundo nasce pequeno e cobre a tela ao chegar', () => {
    expect(portalRadius(0)).toBeLessThan(0.03)
    expect(portalRadius(1)).toBe(1)
    expect(portalRadius(0.5)).toBeGreaterThan(portalRadius(0.3))
  })

  it('o clarão de cada passagem cresce de mundo para mundo', () => {
    const peak = (i: number): number => passFlash(WORLD_AT[i] + 20)
    for (let i = 2; i < 9; i++) expect(peak(i)).toBeGreaterThan(peak(i - 1))
    expect(passFlash(WORLD_FROM - 200)).toBe(0)
  })

  it('selos acendem um a um', () => {
    expect(sealAt(SEAL_AT[3] - 1, 3)).toBe(0)
    expect(sealAt(SEAL_AT[3] + 400, 3)).toBe(1)
    expect(sealAt(SEAL_AT[4] - 1, 4)).toBe(0)
  })

  it('letras cravadas uma a uma, depois da coroa', () => {
    expect(LETTER_AT).toHaveLength(8)
    for (let i = 1; i < 8; i++) expect(LETTER_AT[i]).toBeGreaterThan(LETTER_AT[i - 1])
    expect(letterAt(LETTER_AT[2] - 1, 2)).toBe(0)
    expect(letterAt(LETTER_AT[2] + 500, 2)).toBe(1)
  })

  it('o colapso leva tudo a zero antes da coroação', () => {
    expect(collapseAt(4000)).toBe(1)
    expect(collapseAt(CORONATION_MS - 60)).toBe(0)
  })

  it('pelo menos quatro impactos no canvas, mais o do overlay', () => {
    expect(CANVAS_IMPACTS.length).toBeGreaterThanOrEqual(4)
    expect(CANVAS_IMPACTS.some((q) => q.at === CROWN_LAND_MS)).toBe(true)
    const out = { x: 0, y: 0 }
    quake(CROWN_LAND_MS + 30, out)
    expect(Math.hypot(out.x, out.y)).toBeGreaterThan(0)
    quake(150, out)
    expect(out).toEqual({ x: 0, y: 0 })
  })

  it('o clarão dura dois quadros e some', () => {
    expect(flashOf(1000, 1000)).toBe(1)
    expect(flashOf(999, 1000)).toBe(0)
    expect(flashOf(1500, 1000)).toBe(0)
  })

  it('some no fim', () => {
    expect(fadeAt(7000)).toBe(1)
    expect(fadeAt(APEX_MS)).toBe(0)
  })

  it('reparte o orçamento de partículas sem passar dele', () => {
    for (const b of [0, 1, 7, 40, 80, 86]) {
      const c = apexCounts(b)
      const sum = c.coins + c.motes + c.sparks + c.rain + c.chips
      expect(sum).toBe(b)
      for (const v of Object.values(c)) expect(v).toBeGreaterThanOrEqual(0)
    }
  })
})
