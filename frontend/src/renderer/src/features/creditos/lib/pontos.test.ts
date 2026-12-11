import { describe, expect, it } from 'vitest'
import { formatPontos, pontosEPreco, pontosNumero, signedPontos } from './pontos'

describe('pontosNumero', () => {
  it.each([
    [100000, '1.000'],
    [2500, '25'],
    [11258, '112,58'],
    [350, '3,5'],
    [1, '0,01'],
    [0, '0'],
    [-1000, '−10'],
    [-125, '−1,25']
  ])('%i centavos viram "%s"', (cents, text) => {
    expect(pontosNumero(cents)).toBe(text)
  })
})

describe('formatPontos', () => {
  it('inteiro sem casas, com o plural certo', () => {
    expect(formatPontos(100000)).toBe('1.000 pontos')
    expect(formatPontos(2500)).toBe('25 pontos')
    expect(formatPontos(0)).toBe('0 pontos')
  })
  it('um ponto (positivo ou negativo) fica no singular', () => {
    expect(formatPontos(100)).toBe('1 ponto')
    expect(formatPontos(-100)).toBe('−1 ponto')
  })
  it('fração com até duas casas', () => {
    expect(formatPontos(11258)).toBe('112,58 pontos')
    expect(formatPontos(350)).toBe('3,5 pontos')
    expect(formatPontos(-400)).toBe('−4 pontos')
  })
})

describe('signedPontos', () => {
  it('entrada com "+", saída com "−"', () => {
    expect(signedPontos(2500)).toBe('+25 pontos')
    expect(signedPontos(-1000)).toBe('−10 pontos')
    expect(signedPontos(100)).toBe('+1 ponto')
    expect(signedPontos(0)).toBe('0 pontos')
  })
})

describe('pontosEPreco', () => {
  it('o que recebe e o que paga', () => {
    expect(pontosEPreco(2500)).toBe('25 pontos · R$ 25,00')
    expect(pontosEPreco(100000)).toBe('1.000 pontos · R$ 1.000,00')
  })
})
