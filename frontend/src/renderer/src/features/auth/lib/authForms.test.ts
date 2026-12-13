import { describe, expect, it } from 'vitest'
import {
  passwordStrength,
  strengthLabel,
  validateRegister,
  validateRegisterStep,
  validateReset,
  type RegisterValues
} from './authForms'

const valid: RegisterValues = {
  username: 'hugo_1',
  displayName: 'Hugo',
  email: 'hugo@exemplo.com',
  password: 'senha-forte-123',
  birthday: { day: null, month: null, year: null }
}

describe('validateRegister', () => {
  it('não acusa nada em dados válidos', () => {
    expect(validateRegister(valid)).toEqual({})
  })

  it('devolve um erro por campo, todos de uma vez', () => {
    const errors = validateRegister({
      ...valid,
      username: 'a@b',
      displayName: '  ',
      email: 'admin',
      password: 'curta'
    })
    expect(Object.keys(errors).sort()).toEqual(
      ['displayName', 'email', 'password', 'username'].sort()
    )
  })

  it('nome de exibição sem invisíveis, controle ou bidi (emoji com ZWJ vale)', () => {
    for (const bad of ['\u{200b}', 'Hu\u{0}go', 'Hu\u{202e}go', '\u{3164}', 'Hu\ngo']) {
      expect(
        validateRegister({ ...valid, displayName: bad }).displayName,
        JSON.stringify(bad)
      ).toBe('O nome de exibição não pode ter caracteres invisíveis ou de controle.')
    }
    expect(validateRegister({ ...valid, displayName: '👨\u{200d}👩\u{200d}👧' })).toEqual({})
  })

  it('senha acima de 72 bytes é recusada', () => {
    const long = 'é'.repeat(37)
    expect(validateRegister({ ...valid, password: long }).password).toMatch(/72/)
  })
})

describe('validateReset', () => {
  it('exige só uma senha válida (sem confirmação: o olho mostra a senha)', () => {
    expect(validateReset('senha-forte-123')).toEqual({})
    expect(validateReset('curta').password).toBeDefined()
  })
})

describe('passwordStrength', () => {
  it('vai de vazia a forte', () => {
    expect(passwordStrength('')).toBe(0)
    expect(passwordStrength('abc')).toBe(1)
    expect(passwordStrength('Senha-Forte-123!')).toBe(4)
  })
})

describe('validateRegisterStep', () => {
  it('passo 1 confere só o nome de exibição e o de usuário', () => {
    const errors = validateRegisterStep(1, { ...valid, displayName: '', username: 'a', email: 'x' })
    expect(Object.keys(errors).sort()).toEqual(['displayName', 'username'])
  })

  it('passo 2 confere só e-mail e senha', () => {
    const errors = validateRegisterStep(2, { ...valid, username: 'a', email: 'x', password: '1' })
    expect(Object.keys(errors).sort()).toEqual(['email', 'password'])
  })

  it('passo 3 confere só o aniversário (opcional, mas inteiro)', () => {
    expect(validateRegisterStep(3, { ...valid, username: 'a' })).toEqual({})
    const half = { day: 3, month: null, year: null }
    expect(Object.keys(validateRegisterStep(3, { ...valid, birthday: half }))).toEqual(['birthday'])
  })
})

describe('strengthLabel', () => {
  it('dá nome a cada nível', () => {
    expect(strengthLabel(0)).toBe('')
    expect(strengthLabel(1)).toBe('Fraca')
    expect(strengthLabel(4)).toBe('Forte')
  })
})
