import { describe, expect, it } from 'vitest'
import { dragScale, parseSize, STAGE_MIN, stageKeyStep, stageScale } from './liveSize'

describe('stageScale', () => {
  it('sem escolha guardada, a live ocupa o palco como sempre', () => {
    expect(stageScale(null)).toBe(1)
  })
  it('nunca some nem passa do palco', () => {
    expect(stageScale(0.01)).toBe(STAGE_MIN)
    expect(stageScale(3)).toBe(1)
    expect(stageScale(0.6)).toBe(0.6)
  })
})

describe('dragScale (canto da live, que fica centrada no palco)', () => {
  const center = { x: 500, y: 300 }
  const corner = { x: 900, y: 525 }
  it('arrastar o canto até a metade do caminho do centro deixa a live com metade', () => {
    expect(dragScale(1, center, corner, { x: 700, y: 412.5 })).toBeCloseTo(0.5)
  })
  it('arrastar para fora aumenta, até o tamanho do palco', () => {
    expect(dragScale(0.5, center, { x: 700, y: 412.5 }, { x: 800, y: 468.75 })).toBeCloseTo(0.75)
    expect(dragScale(0.5, center, { x: 700, y: 412.5 }, { x: 5000, y: 3000 })).toBe(1)
  })
  it('passar do centro para na menor; pegar bem no centro não mexe', () => {
    expect(dragScale(1, center, corner, { x: 0, y: 0 })).toBe(STAGE_MIN)
    expect(dragScale(0.7, center, center, corner)).toBe(0.7)
  })
})

describe('stageKeyStep', () => {
  it('setas para cima/direita aumentam, para baixo/esquerda diminuem', () => {
    expect(stageKeyStep(0.5, 'ArrowUp')).toBeCloseTo(0.55)
    expect(stageKeyStep(0.5, 'ArrowRight')).toBeCloseTo(0.55)
    expect(stageKeyStep(0.5, 'ArrowDown')).toBeCloseTo(0.45)
    expect(stageKeyStep(0.5, 'ArrowLeft')).toBeCloseTo(0.45)
  })
  it('passos seguidos não acumulam sujeira no número guardado', () => {
    expect(stageKeyStep(stageKeyStep(1, 'ArrowDown')!, 'ArrowDown')).toBe(0.9)
  })
  it('Home e End vão ao menor e ao maior; outra tecla não é com ela', () => {
    expect(stageKeyStep(0.5, 'Home')).toBe(STAGE_MIN)
    expect(stageKeyStep(0.5, 'End')).toBe(1)
    expect(stageKeyStep(0.5, 'a')).toBeNull()
  })
})

describe('parseSize', () => {
  it('número guardado volta; vazio, lixo ou negativo = sem escolha', () => {
    expect(parseSize('0.6')).toBe(0.6)
    for (const raw of [null, '', ' ', 'abc', 'NaN', '-3', '0', 'Infinity']) {
      expect(parseSize(raw)).toBeNull()
    }
  })
})
