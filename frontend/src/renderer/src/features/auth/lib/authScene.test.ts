import { describe, expect, it } from 'vitest'
import {
  AUTH_NOTES,
  avatarFor,
  filledFraction,
  FLICKER_STEPS,
  lampLevel,
  resendLabel
} from './authScene'

describe('lampLevel', () => {
  it('no login a luz cresce com cada campo preenchido', () => {
    expect(lampLevel('login', 0)).toBeCloseTo(0.3)
    expect(lampLevel('login', 0.5)).toBeCloseTo(0.55)
    expect(lampLevel('login', 1)).toBeCloseTo(0.8)
  })

  it('cada passo do cadastro acende mais que o anterior', () => {
    expect(lampLevel('cad2', 0)).toBeGreaterThan(lampLevel('cad1', 1))
    expect(lampLevel('cad3', 0)).toBeGreaterThan(lampLevel('cad2', 0))
  })

  it('conta pronta e e-mail confirmado: luz cheia', () => {
    expect(lampLevel('pronto', 0)).toBe(1)
    expect(lampLevel('confirmado', 0)).toBe(1)
  })

  it('com erro a luz baixa', () => {
    expect(lampLevel('login', 1, true)).toBeCloseTo(0.3)
  })

  it('a fração fica entre 0 e 1', () => {
    expect(lampLevel('login', 5)).toBeCloseTo(0.8)
    expect(lampLevel('login', -1)).toBeCloseTo(0.3)
  })
})

describe('AUTH_NOTES', () => {
  it('tem o bilhete de cada tela', () => {
    expect(AUTH_NOTES.login).toBe('deixei a luz acesa pra você')
    expect(AUTH_NOTES.enviado).toBe('olha o spam também!')
  })
})

describe('FLICKER_STEPS', () => {
  it('pisca e termina acesa', () => {
    expect(FLICKER_STEPS.at(-1)).toBe(1)
    expect(Math.min(...FLICKER_STEPS)).toBeLessThan(0.5)
  })
})

describe('resendLabel', () => {
  it('conta os segundos com dois dígitos e libera no zero', () => {
    expect(resendLabel(45)).toBe('Reenviar em 0:45')
    expect(resendLabel(7)).toBe('Reenviar em 0:07')
    expect(resendLabel(0)).toBe('Reenviar link')
  })

  it('passa de um minuto', () => {
    expect(resendLabel(75)).toBe('Reenviar em 1:15')
  })
})

describe('avatarFor', () => {
  it('inicial maiúscula e o mesmo degradê para o mesmo nome', () => {
    expect(avatarFor('nico').initial).toBe('N')
    expect(avatarFor('Nico').gradient).toBe(avatarFor('Nico').gradient)
  })

  it('sem nome: interrogação', () => {
    expect(avatarFor('  ').initial).toBe('?')
  })
})

describe('filledFraction', () => {
  it('conta os campos com texto (espaço não conta)', () => {
    expect(filledFraction(['', ''])).toBe(0)
    expect(filledFraction(['nico', ' '])).toBe(0.5)
    expect(filledFraction(['nico', 'x'])).toBe(1)
  })

  it('sem campos (passo do aniversário, opcional) já está aceso', () => {
    expect(filledFraction([])).toBe(1)
  })
})
