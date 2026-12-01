import { describe, expect, it } from 'vitest'
import {
  arcsAt,
  backdropAt,
  beamAt,
  bladesAt,
  CANVAS_QUAKES,
  chunkGone,
  convergeAt,
  CONVERGE_FROM,
  CUTS,
  DUST_FROM,
  facetsAt,
  FACETS_TO,
  fadeAt,
  gemLitAt,
  kaleidoAt,
  laserAt,
  lumenCounts,
  LUMEN_IMPACT_MS,
  LUMEN_MS,
  LUMEN_TITLE_MS,
  MESH_CLOSE,
  meshGlowAt,
  novaAt,
  NOVA_AT,
  numberPose,
  quakeX,
  quakeY,
  REFRACT_FROM,
  REVEAL_AT,
  speedAt,
  STONE_FROM,
  travelAt,
  TUNNEL_FROM,
  TUNNEL_TO,
  whiteOut,
  ARCHES_PASSED,
  BEAM_HIT
} from './lumenTimeline'

/** Um quadro a 60 Hz. */
const FRAME = 1000 / 60

describe('linha do tempo da catedral de luz (marco 70)', () => {
  it('os sete atos vêm em ordem e os três impactos ficam separados', () => {
    expect(BEAM_HIT).toBeLessThan(REFRACT_FROM + 100)
    expect(REFRACT_FROM).toBeLessThan(MESH_CLOSE)
    expect(MESH_CLOSE).toBeLessThan(LUMEN_IMPACT_MS)
    expect(TUNNEL_FROM).toBeGreaterThan(LUMEN_IMPACT_MS)
    expect(STONE_FROM).toBeLessThan(TUNNEL_TO)
    for (let i = 1; i < CUTS.length; i++) expect(CUTS[i]).toBeGreaterThan(CUTS[i - 1])
    expect(CUTS[0]).toBeGreaterThan(STONE_FROM)
    expect(REVEAL_AT).toBe(CUTS[CUTS.length - 1])
    expect(LUMEN_TITLE_MS).toBe(REVEAL_AT)
    expect(CONVERGE_FROM).toBeGreaterThan(REVEAL_AT)
    expect(NOVA_AT).toBeGreaterThan(CONVERGE_FROM)
    expect(DUST_FROM).toBeGreaterThanOrEqual(NOVA_AT)
    // Impacto 1 no overlay; 2 e 3 dentro do canvas, com folga entre eles.
    expect(CANVAS_QUAKES.map((q) => q.at)).toEqual([REVEAL_AT, NOVA_AT])
    expect(REVEAL_AT - LUMEN_IMPACT_MS).toBeGreaterThan(1500)
    expect(NOVA_AT - REVEAL_AT).toBeGreaterThan(600)
    // Mais longa que o 40 (4,3 s): cerca de 5,5 s.
    expect(LUMEN_MS).toBe(5500)
    // O título entra com tempo para ser lido.
    expect(LUMEN_MS - LUMEN_TITLE_MS).toBeGreaterThan(1800)
  })

  it('o feixe desce até o diamante, que acende por dentro', () => {
    expect(beamAt(0)).toBe(0)
    expect(beamAt(BEAM_HIT)).toBe(1)
    expect(gemLitAt(BEAM_HIT - 1)).toBe(0)
    expect(gemLitAt(BEAM_HIT + 400)).toBe(1)
    expect(backdropAt(0)).toBe(0)
    expect(backdropAt(400)).toBe(1)
    // Na poeira o escuro devolve o app, mas não some de uma vez.
    expect(backdropAt(LUMEN_MS)).toBeCloseTo(0.2)
  })

  it('as lâminas varrem até o impacto e a malha fecha antes dele', () => {
    expect(bladesAt(REFRACT_FROM - 1)).toBe(0)
    expect(bladesAt(1200)).toBe(1)
    expect(bladesAt(LUMEN_IMPACT_MS)).toBe(0)
    expect(meshGlowAt(MESH_CLOSE)).toBe(0)
    expect(meshGlowAt(LUMEN_IMPACT_MS)).toBe(1)
  })

  it('branco no impacto 1 por menos de 2 quadros, depois some', () => {
    expect(whiteOut(LUMEN_IMPACT_MS - 1)).toBe(0)
    expect(whiteOut(LUMEN_IMPACT_MS)).toBe(1)
    expect(whiteOut(LUMEN_IMPACT_MS + 2 * FRAME)).toBeLessThan(1)
    expect(whiteOut(LUMEN_IMPACT_MS + 200)).toBe(0)
  })

  it('as facetas voam a partir do impacto e o caleidoscópio aparece atrás', () => {
    expect(facetsAt(LUMEN_IMPACT_MS)).toBe(0)
    expect(facetsAt(FACETS_TO)).toBe(1)
    expect(kaleidoAt(LUMEN_IMPACT_MS - 1)).toBe(0)
    expect(kaleidoAt(LUMEN_IMPACT_MS)).toBe(1)
    expect(kaleidoAt(2000)).toBe(1)
    // Vira rosácea apagada atrás da pedra e some na supernova.
    expect(kaleidoAt(3600)).toBeCloseTo(0.3)
    expect(kaleidoAt(NOVA_AT + 250)).toBe(0)
  })

  it('o voo acelera, passa todos os arcos e freia no fim do túnel', () => {
    expect(travelAt(TUNNEL_FROM)).toBe(0)
    expect(travelAt(TUNNEL_TO)).toBe(ARCHES_PASSED)
    expect(speedAt((TUNNEL_FROM + TUNNEL_TO) / 2)).toBeCloseTo(1)
    expect(speedAt(TUNNEL_FROM)).toBe(0)
    expect(speedAt(TUNNEL_TO)).toBe(0)
    let last = -1
    for (let t = TUNNEL_FROM; t <= TUNNEL_TO; t += 50) {
      expect(travelAt(t)).toBeGreaterThanOrEqual(last)
      last = travelAt(t)
    }
  })

  it('cada corte: o laser varre, apaga e o pedaço voa', () => {
    for (const c of CUTS) {
      expect(laserAt(c - 200, c).alpha).toBe(0)
      expect(laserAt(c, c).run).toBe(1)
      expect(laserAt(c + 200, c).alpha).toBe(0)
      expect(chunkGone(c - 1, c)).toBe(0)
      expect(chunkGone(c + 600, c)).toBe(1)
    }
  })

  it('feixes convergem até a supernova, que clareia e abre os arcos', () => {
    expect(convergeAt(CONVERGE_FROM)).toBe(0)
    expect(convergeAt(NOVA_AT)).toBe(1)
    expect(convergeAt(NOVA_AT + 1)).toBe(0)
    expect(novaAt(NOVA_AT - 1)).toBe(0)
    expect(novaAt(NOVA_AT)).toBe(1)
    expect(novaAt(NOVA_AT + 700)).toBe(0)
    expect(arcsAt(NOVA_AT)).toBe(0)
    expect(arcsAt(NOVA_AT + 1000)).toBe(1)
  })

  it('treme dentro do canvas só nos impactos 2 e 3', () => {
    for (const t of [0, LUMEN_IMPACT_MS + 30, 2500, REVEAL_AT - 1, 4000, LUMEN_MS - 1]) {
      expect(quakeX(t), String(t)).toBe(0)
      expect(quakeY(t), String(t)).toBe(0)
    }
    expect(Math.abs(quakeX(REVEAL_AT + 15)) + Math.abs(quakeY(REVEAL_AT + 15))).toBeGreaterThan(2)
    expect(Math.abs(quakeX(NOVA_AT + 15)) + Math.abs(quakeY(NOVA_AT + 15))).toBeGreaterThan(3)
  })

  it('o número entra no corte, dá o soco na revelação e some com o título', () => {
    expect(numberPose(CUTS[0] - 1).alpha).toBe(0)
    expect(numberPose(REVEAL_AT + 40).scale).toBeGreaterThan(1.05)
    expect(numberPose(4000)).toEqual({ alpha: 1, scale: 1, lift: 0 })
    expect(numberPose(LUMEN_MS - 1).alpha).toBeLessThan(0.05)
    expect(numberPose(LUMEN_MS).alpha).toBe(0)
  })

  it('apaga no fim', () => {
    expect(fadeAt(0)).toBe(1)
    expect(fadeAt(4600)).toBe(1)
    expect(fadeAt(LUMEN_MS)).toBe(0)
  })

  it('divide o orçamento sem passar dele', () => {
    for (const b of [0, 1, 7, 40, 68, 80, 90]) {
      const c = lumenCounts(b)
      expect(c.motes + c.sparks + c.glints + c.dust).toBe(b)
    }
    expect(lumenCounts(-3).dust).toBe(0)
  })
})
