import { describe, expect, it } from 'vitest'
import { DEFAULT_PLATFORM, errorMessage, parseRiotId, platformLabel } from './riot'

describe('parseRiotId', () => {
  it('nome#tag, sem espaço nas pontas', () => {
    expect(parseRiotId('Mugis#BR1')).toEqual({ name: 'Mugis', tag: 'BR1', id: 'Mugis#BR1' })
    expect(parseRiotId('  Faker Fã #  KR1 ')).toEqual({
      name: 'Faker Fã',
      tag: 'KR1',
      id: 'Faker Fã#KR1'
    })
  })

  it('nome de 3 a 16 e tag de 3 a 5 caracteres', () => {
    expect(parseRiotId('abc#123')).not.toBeNull()
    expect(parseRiotId(`${'a'.repeat(16)}#12345`)).not.toBeNull()
    expect(parseRiotId('ab#123')).toBeNull()
    expect(parseRiotId(`${'a'.repeat(17)}#123`)).toBeNull()
    expect(parseRiotId('abc#12')).toBeNull()
    expect(parseRiotId('abc#123456')).toBeNull()
  })

  it('sem # ou com mais de um', () => {
    expect(parseRiotId('Mugis')).toBeNull()
    expect(parseRiotId('Mu#gis#BR1')).toBeNull()
    expect(parseRiotId('')).toBeNull()
  })
})

describe('plataformas', () => {
  it('padrão br1 e nome de cada uma', () => {
    expect(DEFAULT_PLATFORM).toBe('br1')
    expect(platformLabel('br1')).toBe('Brasil (BR)')
    expect(platformLabel('euw1')).toBe('Europa Oeste (EUW)')
    expect(platformLabel('xx9')).toBe('XX9')
  })
})

describe('errorMessage', () => {
  it('pelo código, com o genérico de reserva', () => {
    expect(errorMessage('invalid_riot_id')).toBe('Use o formato nome#tag, como Mugis#BR1.')
    expect(errorMessage('riot_not_found')).toBe('Não achamos esse Riot ID nessa região.')
    expect(errorMessage('rate_limited')).toBe('A Riot pediu uma pausa. Tente de novo em instantes.')
    expect(errorMessage()).toBe('Não deu para salvar agora. Tente de novo em instantes.')
  })
})
