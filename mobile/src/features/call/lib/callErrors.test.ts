import { ApiError } from '../../../shared/api/client'
import { callErrorMessage, dmCallErrorMessage, groupCallErrorMessage } from './callErrors'

describe('callErrorMessage', () => {
  it('sala trancada (423)', () => {
    expect(callErrorMessage(new ApiError(423, 'call is locked'))).toBe('Sala trancada. Peça para alguém abrir.')
  })

  it('sem permissão (403)', () => {
    expect(callErrorMessage(new ApiError(403, 'not allowed'))).toBe('Você não tem permissão para entrar nesse canal de voz.')
  })

  it('ocupado (409)', () => {
    expect(callErrorMessage(new ApiError(409, 'busy'))).toBe('Essa pessoa já está em outra chamada.')
  })

  it('canal cheio (pelo código)', () => {
    expect(callErrorMessage(new ApiError(400, 'cheio', 'channel_full'))).toBe('Esse canal está cheio.')
  })

  it('canal 18+ sem a idade confirmada: diz onde confirmar', () => {
    expect(callErrorMessage(new ApiError(403, 'x', 'age_restricted'))).toContain('Abra o chat dele para confirmar sua idade')
  })

  it('qualquer outro erro vira a mensagem genérica', () => {
    expect(callErrorMessage(new ApiError(500, 'boom'))).toBe('Não foi possível entrar na chamada. Tente de novo.')
    expect(callErrorMessage(new Error('rede'))).toBe('Não foi possível entrar na chamada. Tente de novo.')
  })
})

describe('groupCallErrorMessage', () => {
  it('fala do grupo, não de canal de voz', () => {
    expect(groupCallErrorMessage(new ApiError(403, 'x'))).toBe('Você não faz mais parte desse grupo.')
    expect(groupCallErrorMessage(new ApiError(404, 'x'))).toBe('Essa chamada já acabou.')
    expect(groupCallErrorMessage(new ApiError(429, 'x'))).toContain('várias vezes seguidas')
    expect(groupCallErrorMessage(new Error('rede'))).toBe('Não foi possível entrar na chamada. Tente de novo.')
  })
})

describe('dmCallErrorMessage', () => {
  it('nunca fala de canal de voz', () => {
    expect(dmCallErrorMessage(new ApiError(403, 'x'))).toBe('Não foi possível entrar nessa chamada. Tente ligar de novo.')
    expect(dmCallErrorMessage(new ApiError(404, 'x'))).toBe('Essa chamada já acabou.')
    expect(dmCallErrorMessage(new ApiError(409, 'x'))).toBe('Você já está em outra chamada. Saia dela e tente de novo.')
    expect(dmCallErrorMessage(new ApiError(429, 'x'))).toContain('várias vezes seguidas')
    expect(dmCallErrorMessage(new Error('rede'))).toBe('Não foi possível entrar na chamada. Tente de novo.')
  })
})
