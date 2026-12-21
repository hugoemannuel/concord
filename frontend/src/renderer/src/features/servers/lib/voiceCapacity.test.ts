import { describe, expect, it } from 'vitest'
import { capacityTitle, parseUserLimit, voiceCapacity } from './voiceCapacity'

describe('voiceCapacity', () => {
  it('sem limite: só a contagem (nada no canal vazio)', () => {
    expect(voiceCapacity(0, 0)).toEqual({ label: '', full: false })
    expect(voiceCapacity(3, undefined)).toEqual({ label: '3', full: false })
  })

  it('com limite: "3/5", até com o canal vazio', () => {
    expect(voiceCapacity(0, 5)).toEqual({ label: '0/5', full: false })
    expect(voiceCapacity(3, 5)).toEqual({ label: '3/5', full: false })
  })

  it('cheio no limite e acima dele (moderador passou, ou o limite diminuiu)', () => {
    expect(voiceCapacity(5, 5).full).toBe(true)
    expect(voiceCapacity(6, 5)).toEqual({ label: '6/5', full: true })
  })
})

describe('capacityTitle', () => {
  it('diz a lotação por extenso', () => {
    expect(capacityTitle(1, 0)).toBe('1 pessoa')
    expect(capacityTitle(3, 0)).toBe('3 pessoas')
    expect(capacityTitle(3, 5)).toBe('3 de 5 pessoas')
    expect(capacityTitle(1, 1)).toBe('1 de 1 pessoa')
  })
})

describe('parseUserLimit', () => {
  it('fica entre 0 e 99, inteiro', () => {
    expect(parseUserLimit('')).toBe(0)
    expect(parseUserLimit('abc')).toBe(0)
    expect(parseUserLimit('-3')).toBe(0)
    expect(parseUserLimit('5.9')).toBe(5)
    expect(parseUserLimit('250')).toBe(99)
  })
})
