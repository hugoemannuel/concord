import { describe, expect, it } from 'vitest'
import { AMOUNTS_CENTS, blockedLabel, daysLeft, deadlineLabel, formatBRL, parseAmount, positionLabel } from './apoio'

describe('apoio lib', () => {
  it('oferece os valores R$ 5, 10, 25 e 50', () => {
    expect(AMOUNTS_CENTS).toEqual([500, 1000, 2500, 5000])
  })

  it('lê o valor digitado em "Outro"', () => {
    expect(parseAmount('12')).toBe(1200)
    expect(parseAmount('12,50')).toBe(1250)
    expect(parseAmount('R$ 12,50')).toBe(1250)
    expect(parseAmount('12.5')).toBe(1250)
    expect(parseAmount('1.000')).toBe(100000)
    expect(parseAmount('2')).toBe(200)
  })

  it('recusa fora de R$ 2 a R$ 1.000 e lixo', () => {
    expect(parseAmount('1,99')).toBeNull()
    expect(parseAmount('1000,01')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('-5')).toBeNull()
  })

  it('formata em reais', () => {
    expect(formatBRL(2500)).toBe('R$ 25,00')
    expect(formatBRL(100000)).toBe('R$ 1.000,00')
    expect(formatBRL(205)).toBe('R$ 2,05')
  })

  it('conta os dias que faltam (arredonda para cima, nunca negativo)', () => {
    const now = new Date('2026-12-10T12:00:00Z')
    expect(daysLeft('2026-12-12T11:00:00Z', now)).toBe(2)
    expect(daysLeft('2026-12-10T13:00:00Z', now)).toBe(1)
    expect(daysLeft('2026-12-09T12:00:00Z', now)).toBe(0)
  })

  it('explica por que não dá para apoiar', () => {
    expect(blockedLabel('email')).toBe('Confirme seu e-mail para apoiar')
    expect(blockedLabel('guest')).toBe('Crie sua conta para apoiar')
    expect(blockedLabel('bot')).toBe('Bots não apoiam')
    expect(blockedLabel('')).toBeNull()
  })

  it('diz a posição de quem vê', () => {
    expect(positionLabel(3)).toBe('Você está em 3º')
    expect(positionLabel(0)).toBe('Você ainda não apoiou nesta campanha')
  })
})

describe('deadlineLabel', () => {
  it('mostra dia e hora de Brasília', () => {
    expect(deadlineLabel('2026-12-31T23:59:00-03:00')).toBe('31/12 às 23h59')
    expect(deadlineLabel('2026-12-05T12:00:00Z')).toBe('05/12 às 09h00')
  })
})
