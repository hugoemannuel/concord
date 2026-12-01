import { describe, expect, it } from 'vitest'
import {
  beamAt,
  bulgeAt,
  COLLAPSE_FROM,
  crtAt,
  CRT_FROM,
  DUST_FROM,
  fadeAt,
  FADE_FROM,
  FALL_FROM,
  FORM_FROM,
  FORM_TO,
  formAt,
  gatherAt,
  invertAt,
  invertRadiusAt,
  INVERT_BEATS,
  LINE_TO,
  lineAt,
  pullAt,
  QUASAR_MS,
  quasarFlashAt,
  rebornHoleAt,
  shakeAt,
  snapAt,
  TUNNEL_FROM,
  voidCounts,
  VOID_IMPACT_MS,
  VOID_MS,
  VOID_TITLE_MS,
  waveAt,
  whiteAt,
  WHITE_HOLE_MS,
  zoomAt
} from './voidTimeline'

describe('linha do tempo do horizonte de eventos (marco 80)', () => {
  it('os atos vêm em ordem: deriva, formação, queda, horizonte, silêncio, túnel, buraco branco, quasar, poeira', () => {
    const order = [
      FORM_FROM,
      FALL_FROM,
      FORM_TO,
      CRT_FROM,
      VOID_IMPACT_MS,
      LINE_TO,
      TUNNEL_FROM,
      ...INVERT_BEATS,
      WHITE_HOLE_MS,
      VOID_TITLE_MS,
      COLLAPSE_FROM,
      QUASAR_MS,
      DUST_FROM,
      FADE_FROM,
      VOID_MS
    ]
    for (let i = 1; i < order.length; i++)
      expect(order[i], String(order[i])).toBeGreaterThan(order[i - 1])
    // Mais longo que o 40 (4,3 s): é o marco que tem que superar todos até aqui.
    expect(VOID_MS).toBeGreaterThanOrEqual(5800)
    expect(VOID_MS).toBeLessThanOrEqual(6000)
    // Os três impactos: o horizonte (overlay), o buraco branco e o quasar.
    expect(VOID_IMPACT_MS).toBe(2500)
    expect(WHITE_HOLE_MS - VOID_IMPACT_MS).toBeGreaterThan(1000)
    expect(QUASAR_MS - WHITE_HOLE_MS).toBeGreaterThan(500)
  })

  it('a cena entra e some junto com o título em DOM (82% do tempo dele)', () => {
    expect(fadeAt(0)).toBe(0)
    expect(fadeAt(400)).toBe(1)
    expect(fadeAt(FADE_FROM)).toBe(1)
    expect(fadeAt(VOID_MS)).toBe(0)
    expect(FADE_FROM).toBe(Math.round(VOID_TITLE_MS + 0.82 * (VOID_MS - VOID_TITLE_MS)))
    expect(VOID_MS - VOID_TITLE_MS).toBeGreaterThan(1500)
  })

  it('o buraco nasce de um ponto e a câmera cai até o horizonte', () => {
    expect(formAt(FORM_FROM)).toBe(0)
    expect(formAt(FORM_TO)).toBe(1)
    expect(pullAt(0)).toBe(0)
    expect(pullAt(1600)).toBeGreaterThan(pullAt(1000))
    expect(zoomAt(FALL_FROM)).toBe(1)
    expect(zoomAt(VOID_IMPACT_MS)).toBeCloseTo(22, 5)
    expect(zoomAt(2300)).toBeGreaterThan(zoomAt(2000))
    // A imagem fecha numa linha só nos últimos quadros antes do preto.
    expect(crtAt(CRT_FROM - 1)).toBe(1)
    expect(crtAt(VOID_IMPACT_MS)).toBeLessThan(0.01)
  })

  it('no silêncio só existe o traço branco: encolhe, afina e vira um ponto que treme menos', () => {
    expect(lineAt(VOID_IMPACT_MS - 1).thick).toBe(0)
    const start = lineAt(VOID_IMPACT_MS + 20)
    const mid = lineAt(2620)
    const end = lineAt(LINE_TO + 20)
    expect(start.half).toBeCloseTo(0.5, 5)
    expect(mid.half).toBeLessThan(start.half)
    expect(mid.thick).toBeLessThan(start.thick)
    expect(end.half).toBe(0)
    expect(end.thick).toBeGreaterThan(0)
    expect(end.jitter).toBe(0)
    expect(lineAt(TUNNEL_FROM).thick).toBe(0)
    // Nada de clarão, tremor nem inversão no silêncio.
    for (let t = VOID_IMPACT_MS; t < TUNNEL_FROM; t += 20) {
      expect(whiteAt(t) + quasarFlashAt(t) + shakeAt(t) + invertAt(t)).toBe(0)
    }
  })

  it('as cores invertem em pulsos curtos dentro do túnel', () => {
    for (const b of INVERT_BEATS) {
      expect(invertAt(b + 20)).toBe(1)
      expect(invertRadiusAt(b + 20)).toBeLessThan(invertRadiusAt(b + 120))
      expect(invertRadiusAt(b + 229)).toBeGreaterThan(0.99)
      expect(invertAt(b + 240)).toBe(0)
    }
    expect(invertAt(TUNNEL_FROM + 100)).toBe(0)
  })

  it('o segundo e o terceiro impactos tremem dentro do canvas; o do quasar é o maior', () => {
    expect(shakeAt(WHITE_HOLE_MS - 1)).toBe(0)
    expect(shakeAt(WHITE_HOLE_MS)).toBeCloseTo(0.6, 5)
    expect(shakeAt(QUASAR_MS)).toBe(1)
    expect(shakeAt(QUASAR_MS + 300)).toBeLessThan(shakeAt(QUASAR_MS + 50))
    expect(shakeAt(QUASAR_MS + 1000)).toBe(0)
    expect(whiteAt(WHITE_HOLE_MS)).toBe(1)
    expect(whiteAt(WHITE_HOLE_MS + 170)).toBe(0)
    expect(quasarFlashAt(QUASAR_MS)).toBe(1)
    expect(quasarFlashAt(QUASAR_MS + 400)).toBe(0)
  })

  it('o buraco de trás encolhe até o colapso e o feixe abre de uma vez e afina', () => {
    expect(rebornHoleAt(WHITE_HOLE_MS)).toBe(0)
    expect(rebornHoleAt(COLLAPSE_FROM)).toBe(1)
    expect(rebornHoleAt(QUASAR_MS)).toBe(0)
    expect(beamAt(QUASAR_MS - 1)).toBe(0)
    expect(beamAt(QUASAR_MS + 70)).toBe(1)
    expect(beamAt(5000)).toBeLessThan(beamAt(QUASAR_MS + 200))
    expect(beamAt(5300)).toBe(0)
    expect(gatherAt(WHITE_HOLE_MS)).toBe(0)
    // A malha estufa no buraco branco e assenta antes do quasar.
    expect(bulgeAt(WHITE_HOLE_MS + 100)).toBe(1)
    expect(bulgeAt(QUASAR_MS)).toBe(0)
    expect(gatherAt(VOID_TITLE_MS + 400)).toBe(1)
  })

  it('a malha estala em ondas que andam para fora (buraco branco e quasar) e segue ondulando', () => {
    expect(waveAt(WHITE_HOLE_MS - 1, 0)).toBe(0)
    // A frente da onda do buraco branco: longe dela, nada.
    expect(waveAt(WHITE_HOLE_MS + 50, 12)).toBe(0)
    expect(Math.abs(waveAt(WHITE_HOLE_MS + 400, 7.35))).toBeGreaterThan(0.05)
    // A do quasar é maior e chega mais longe.
    expect(Math.abs(waveAt(QUASAR_MS + 600, 10.15))).toBeGreaterThan(0.15)
    // No fim a malha ainda ondula, de leve.
    const late = Math.max(...[0, 1, 2, 3, 4].map((d) => Math.abs(waveAt(5600, d))))
    expect(late).toBeGreaterThan(0.02)
    expect(late).toBeLessThan(0.1)
    expect(snapAt(QUASAR_MS + 200)).toBe(1)
    expect(snapAt(QUASAR_MS + 1400)).toBe(0)
  })

  it('as partículas somam exatamente o orçamento', () => {
    for (const b of [0, 1, 7, 40, 56, 72, 80, 120]) {
      const c = voidCounts(b)
      expect(c.motes + c.debris + c.sparks + c.glints, String(b)).toBe(b)
      expect(Math.min(c.motes, c.debris, c.sparks, c.glints)).toBeGreaterThanOrEqual(0)
    }
    expect(voidCounts(-5).motes).toBe(0)
    expect(voidCounts(72).debris).toBeLessThanOrEqual(14)
  })
})
